"""Start the planner with python3 server.py."""
import json
import re
import sqlite3
from contextlib import closing
from datetime import date
import webbrowser
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

PROVIDERS = ("booking.com", "airbnb.com", "airbnb.co.uk", "expedia.com",
             "expedia.co.uk", "hotels.com", "vrbo.com", "agoda.com")
ROOT = Path(__file__).resolve().parent
DATA_DIR = Path.home() / '.holiday-planner'


def validate_url(url):
    if not isinstance(url, str):
        raise ValueError("Enter a valid listing URL.")
    parts = urlsplit(url)
    host = parts.hostname or ""
    if (parts.scheme != "https" or parts.username or parts.password
            or parts.port not in (None, 443) or not any(
                host == domain or host.endswith("." + domain) for domain in PROVIDERS)):
        raise ValueError("Use a public HTTPS accommodation link from a supported provider.")


class Redirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class ListingParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.metadata = {}
        self.listings = []
        self.script = None
        self.capture = None
        self.text = {}
        self.blocked = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta":
            key = attrs.get("property") or attrs.get("name")
            if key and attrs.get("content"):
                self.metadata[key] = attrs["content"]
        markers = {"title": "title", "property_name": "name",
                   "property_address": "address", "hp_address_subtitle": "address"}
        marker = markers.get(tag) or markers.get(attrs.get("data-testid"))
        if "hp_address_subtitle" in (attrs.get("class") or "").split():
            marker = "address"
        if marker and self.capture is None:
            self.capture = (tag, marker, [])
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self.script = []

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)
            return
        if self.capture:
            self.capture[2].append(data)
        if re.search(r"verify (?:that )?you(?: are|'re) not a robot|enable javascript and then reload", data, re.I):
            self.blocked = True

    def handle_endtag(self, tag):
        if self.capture and self.capture[0] == tag:
            _, key, pieces = self.capture
            value = " ".join(" ".join(pieces).split())
            if value:
                self.text.setdefault(key, value)
            self.capture = None
        if tag == "script" and self.script is not None:
            try:
                self.listings.append(json.loads("".join(self.script)))
            except ValueError:
                pass
            self.script = None

    def listing(self):
        pending = self.listings.copy()
        kinds = {"Hotel", "LodgingBusiness", "Resort", "Hostel", "VacationRental",
                 "BedAndBreakfast", "Accommodation", "Apartment", "Motel"}
        while pending:
            item = pending.pop(0)
            if isinstance(item, list):
                pending.extend(item)
            if isinstance(item, dict):
                kind = item.get("@type", [])
                types = [kind] if isinstance(kind, str) else kind
                if isinstance(types, list) and any(isinstance(t, str) and t.rsplit("/", 1)[-1] in kinds for t in types):
                    return item
                pending.extend(value for value in item.values() if isinstance(value, (list, dict)))
        return {}

    def details(self):
        item = self.listing()
        name = item.get("name") or self.text.get("name") or self.metadata.get("og:title", "")
        if not isinstance(name, str) or re.search(r"access denied|captcha|verify you|just a moment|blockchain", name, re.I):
            name = ""
        address = item.get("address")
        if isinstance(address, dict):
            fields = ("streetAddress", "addressLocality", "addressRegion", "postalCode", "addressCountry")
            address = ", ".join(address[key] for key in fields if isinstance(address.get(key), str) and address[key])
        if not isinstance(address, str) or not address.strip():
            address = self.text.get("address", "")
        geo = item.get("geo")
        coordinates = ""
        if isinstance(geo, dict):
            try:
                lat, lon = float(geo["latitude"]), float(geo["longitude"])
                if -90 <= lat <= 90 and -180 <= lon <= 180:
                    coordinates = f"{lat}, {lon}"
            except (KeyError, ValueError, TypeError):
                pass
        return dict(name=name.strip(), address=address if isinstance(address, str) else "", coordinates=coordinates)


def connection():
    DATA_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    return closing(sqlite3.connect(DATA_DIR / "trips.sqlite3"))


def initialize_store():
    with connection() as db, db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS planner (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                revision INTEGER NOT NULL,
                trips TEXT NOT NULL
            )
        """)
        db.execute("INSERT OR IGNORE INTO planner VALUES (1, 0, '[]')")


def validate_records(records, required=(), child_fields=()):
    if not isinstance(records, list):
        raise ValueError("Expected a list of records.")
    ids = set()
    for record in records:
        if not isinstance(record, dict) or any(
            not isinstance(record.get(key), str) or not record[key].strip()
            for key in ("id", *required)
        ):
            raise ValueError("A record is missing required details.")
        if record["id"] in ids:
            raise ValueError("Duplicate record ID.")
        ids.add(record["id"])
        for key, value in record.items():
            if key in child_fields:
                continue
            if not isinstance(value, str):
                raise ValueError("Expected text fields.")
            if value and key in ("date", "start", "end", "arrivalDate"):
                if date.fromisoformat(value).isoformat() != value:
                    raise ValueError("Use YYYY-MM-DD for dates.")
    return records


def validate_trips(trips):
    for trip in validate_records(trips, ("name",), ("plans", "stays", "flights")):
        validate_records(trip.get("plans"), ("name", "date"))
        validate_records(trip.get("stays"), ("name",))
        validate_records(trip.get("flights", []), (
            "name", "airportFrom", "airportTo", "date", "time", "arrivalDate", "arrivalTime"
        ))


class Handler(SimpleHTTPRequestHandler):
    def valid_host(self):
        return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"

    def send_json(self, status, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self, limit):
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= limit or self.headers.get_content_type() != "application/json":
            raise ValueError("Invalid request size or type.")
        data = json.loads(self.rfile.read(length))
        if not isinstance(data, dict):
            raise ValueError("Expected a JSON object.")
        return data

    def do_GET(self):
        if not self.valid_host():
            self.send_error(403)
            return
        if self.path == "/api/trips":
            try:
                with connection() as db:
                    revision, trips = db.execute("SELECT revision, trips FROM planner WHERE id = 1").fetchone()
                self.send_json(200, {"revision": revision, "trips": json.loads(trips)})
            except (sqlite3.Error, OSError, ValueError):
                self.send_json(500, {"error": "The local trip database could not be opened."})
            return
        if urlsplit(self.path).path not in ("/", "/index.html"):
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        if (not self.valid_host() or self.headers.get("Origin") !=
                f"http://127.0.0.1:{self.server.server_port}"):
            self.send_error(403)
            return
        if self.path == "/api/trips":
            self.save_trips()
        elif self.path == "/api/listing":
            self.import_listing()
        else:
            self.send_error(404)

    def save_trips(self):
        try:
            data = self.read_json(8_000_000)
            trips, revision = data.get("trips"), data.get("revision")
            if type(revision) is not int or not 0 <= revision < 2**63 - 1:
                raise ValueError("Invalid database revision.")
            validate_trips(trips)
            with connection() as db, db:
                updated = db.execute(
                    "UPDATE planner SET trips = ?, revision = revision + 1 WHERE id = 1 AND revision = ?",
                    (json.dumps(trips), revision),
                ).rowcount
            if updated:
                self.send_json(200, {"revision": revision + 1})
            else:
                self.send_json(409, {"error": "Trips changed in another tab. Copy any unsaved text, then reload and try again."})
        except (ValueError, RecursionError) as exc:
            self.send_json(422, {"error": str(exc)})
        except (sqlite3.Error, OSError):
            self.send_json(500, {"error": "The local trip database could not be saved."})

    def import_listing(self):
        blocked = ("The listing site is asking for browser verification. Open the listing, "
                   "then paste its name and address using Paste listing details below.")
        try:
            url = self.read_json(10_000).get("url")
            validate_url(url)
            request = Request(url, headers={"User-Agent": "HolidayPlanner/1.0", "Accept": "text/html",
                                           "Accept-Language": "en-GB,en;q=0.9"})
            with build_opener(Redirects()).open(request, timeout=8) as response:
                parser = ListingParser()
                parser.feed(response.read(4_000_000).decode(response.headers.get_content_charset() or "utf-8", errors="replace"))
            title = parser.text.get("title", "")
            if parser.blocked or re.search(r"just a moment|access denied|javascript is disabled|are you a robot", title, re.I):
                self.send_json(422, {"error": blocked})
                return
            result = parser.details()
            if not any(result.values()):
                raise ValueError("This page did not expose accommodation details. Open the listing and paste its name and address below.")
            self.send_json(200, result)
        except HTTPError as exc:
            if exc.code in (401, 403, 429):
                self.send_json(422, {"error": blocked})
            else:
                self.send_json(502, {"error": f"The listing site returned HTTP {exc.code}. Open the listing or paste its details below."})
        except ValueError as exc:
            self.send_json(422, {"error": str(exc)})
        except (URLError, OSError, RecursionError, LookupError):
            self.send_json(502, {"error": "The listing could not be retrieved. Check the link and connection, or paste the details below."})


if __name__ == "__main__":
    import argparse
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--port", type=int, default=8765)
    args.add_argument("--no-browser", action="store_true")
    options = args.parse_args()
    initialize_store()
    with ThreadingHTTPServer(("127.0.0.1", options.port), partial(Handler, directory=ROOT)) as server:
        url = f"http://127.0.0.1:{server.server_port}"
        print(f"Holiday Planner is running at {url}", flush=True)
        if not options.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

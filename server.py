"""Start the planner with python3 server.py."""
import json
import re
import webbrowser
from functools import partial
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

PROVIDERS = ("booking.com", "airbnb.com", "airbnb.co.uk", "expedia.com",
             "expedia.co.uk", "hotels.com", "vrbo.com", "agoda.com")
ROOT = Path(__file__).resolve().parent


def validate_url(url):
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

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta":
            key = attrs.get("property") or attrs.get("name")
            if key and attrs.get("content"):
                self.metadata[key] = attrs["content"]
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self.script = []

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, tag):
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
        name = item.get("name") or self.metadata.get("og:title", "")
        if not isinstance(name, str) or re.search(r"access denied|captcha|verify you|just a moment|blockchain", name, re.I):
            name = ""
        address = item.get("address")
        if isinstance(address, dict):
            fields = ("streetAddress", "addressLocality", "addressRegion", "postalCode", "addressCountry")
            address = ", ".join(address[key] for key in fields if isinstance(address.get(key), str) and address[key])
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


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path not in ("/", "/index.html"):
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        if (self.path != "/api/listing" or self.headers.get("Origin") !=
                f"http://127.0.0.1:{self.server.server_port}"):
            self.send_error(403)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 10000:
                raise ValueError("Enter a valid listing link.")
            url = json.loads(self.rfile.read(length))["url"]
            validate_url(url)
            request = Request(url, headers={"User-Agent": "HolidayPlanner/1.0", "Accept": "text/html"})
            with build_opener(Redirects()).open(request, timeout=8) as response:
                parser = ListingParser()
                parser.feed(response.read(4_000_000).decode(response.headers.get_content_charset() or "utf-8", errors="replace"))
            result = parser.details()
            if not any(result.values()):
                raise ValueError("No accommodation details were available on that page. Enter them manually.")
            status = 200
        except ValueError as error:
            status, result = 422, {"error": str(error)}
        except Exception:
            status, result = 502, {"error": "The listing could not be retrieved. Check the link and connection, or enter the stay manually."}
        body = json.dumps(result).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    import argparse
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--port", type=int, default=8765)
    args.add_argument("--no-browser", action="store_true")
    options = args.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", options.port), partial(Handler, directory=ROOT)) as server:
        url = f"http://127.0.0.1:{server.server_port}"
        print(f"Holiday Planner is running at {url}", flush=True)
        if not options.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

const planner = "http://127.0.0.1:8765/";
const title = "Capture stay in Holiday Planner";
const providers = ["booking.com", "airbnb.com", "airbnb.co.uk", "expedia.com",
  "expedia.co.uk", "hotels.com", "vrbo.com", "agoda.com"];

function supported(url) {
  return url.protocol === "https:" && providers.some(domain =>
    url.hostname === domain || url.hostname.endsWith("." + domain));
}

// Chrome runs this function in the current tab. It has no service worker globals.
function readListing() {
  const clean = value => typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  function textOf(selectors) {
    for (const selector of selectors) {
      for (const element of document.querySelectorAll(selector)) {
        const value = clean(element.innerText || element.textContent);
        if (value) return value;
      }
    }
    return "";
  }

  const kinds = new Set(["Hotel", "LodgingBusiness", "Resort", "Hostel",
    "VacationRental", "BedAndBreakfast", "Accommodation", "Apartment", "Motel",
    "GuestHouse"]);
  const pending = [];
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { pending.push(JSON.parse(script.textContent)); } catch { /* Another block may contain listing data. */ }
  }
  let listing = {};
  while (pending.length) {
    const entry = pending.pop();
    if (!entry || typeof entry !== "object") continue;
    const types = Array.isArray(entry["@type"]) ? entry["@type"] : [entry["@type"]];
    if (types.some(type => typeof type === "string" && kinds.has(type.split("/").pop()))) {
      listing = entry;
      break;
    }
    pending.push(...Object.values(entry).filter(value => value && typeof value === "object"));
  }

  const booking = location.hostname === "booking.com" || location.hostname.endsWith(".booking.com");
  const name = (booking ? textOf(['[data-testid="property_name"]', '[data-testid="property-name"]',
    '#hp_hotel_name h2', 'h2.pp-header__title']) : "") || clean(listing.name) ||
    textOf(['main h1', 'h1']) || clean(document.querySelector('meta[property="og:title"]')?.content);
  const postal = listing.address;
  const structuredAddress = postal && typeof postal === "object"
    ? [postal.streetAddress, postal.addressLocality, postal.addressRegion, postal.postalCode,
        typeof postal.addressCountry === "object" ? postal.addressCountry?.name : postal.addressCountry]
        .map(clean).filter(Boolean).join(", ")
    : clean(postal);
  const address = (booking ? textOf(['[data-testid="property-address"]',
    '[data-testid="property_address"]', '.hp_address_subtitle']) : "") || structuredAddress;
  const mapPoint = document.querySelector('[data-atlas-latlng]')?.getAttribute("data-atlas-latlng");
  const geo = listing.geo || listing.containsPlace?.geo;
  const pair = geo ? [geo.latitude, geo.longitude] : mapPoint?.split(",");
  let coordinates = "";
  if (pair?.length === 2 && pair.every(value => value !== null && value !== undefined && String(value).trim())) {
    const [lat, lon] = pair.map(Number);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) coordinates = lat + ", " + lon;
  }

  const heading = clean(document.title) + " " + name;
  if (!name || /javascript is disabled|verify (that )?you|access denied|just a moment|are you a robot/i.test(heading)) {
    return null;
  }
  return {name: name.slice(0, 300), address: address.slice(0, 600), coordinates};
}

// Read visible reservation fields from an already opened Booking.com page.
function readBooking() {
  const clean = value => (value || "").replace(/[ \t\u00a0]+/g, " ").trim();
  const visible = element => element?.getClientRects().length ? element.innerText || "" : "";
  const pick = selectors => {
    for (const selector of selectors) {
      const value = clean(visible(document.querySelector(selector)));
      if (value) return value;
    }
    return "";
  };
  if (/javascript is disabled|access denied|are you a robot|just a moment/i.test(document.title)) return null;
  const content = (visible(document.querySelector("main")) || visible(document.body)).slice(0, 100_000);
  const findLine = label => content.match(new RegExp("(?:^|\\n)[ \\t]*(?:" + label +
    ")[ \\t]*:?[ \\t]*(?:\\r?\\n[ \\t]*)?([^\\r\\n]+)", "i"))?.[1] || "";
  const name = propertyName();

  function propertyName() {
    const nameSelectors = [
      '[data-testid="property-name"]', '[data-testid="property_name"]',
      '[data-testid="hotel-name"]', '[data-testid="hotel_name"]',
      '[data-testid="accommodation-name"]', '[data-testid="property-title"]',
      '#hotel_name', '#hotelName', '.hotel-name', '.hotel_name',
      '[itemtype$="/Hotel"] [itemprop="name"]',
      '[itemtype$="/LodgingBusiness"] [itemprop="name"]',
      '[itemtype$="/VacationRental"] [itemprop="name"]',
    ];
    const candidate = value => {
      const text = clean(value).replace(/\s+/g, " ");
      if (text.length < 2 || text.length > 300 || !/\p{L}/u.test(text)) return "";
      if (/^(?:(?:view|see|open|visit|go to|show|contact|message|manage|directions to|about|photos? of|check availability|read more)\b|(?:check[ -]?(?:in|out)|confirmation|booking number|pin code|guest name|your details)\b)/i.test(text)) return "";
      if (/^(?:(?:your |this )?(?:booking|reservation|stay|property|accommodation)(?: (?:details|confirmation|confirmed))?|booking\.com|booked|confirmed|hotel|apartment|photo|image|map|policies|location|address)$/i.test(text)) return "";
      return text;
    };

    for (const selector of nameSelectors) {
      for (const element of document.querySelectorAll(selector)) {
        const found = candidate(visible(element));
        if (found) return found;
      }
    }

    // Confirmation pages often link the apartment name back to its public listing.
    for (const link of document.querySelectorAll('main a[href*="/hotel/"], a[href*="/hotel/"]')) {
      if (!URL.canParse(link.href)) continue;
      const url = new URL(link.href);
      if (url.protocol !== "https:" || !/^(?:.+\.)?booking\.com$/i.test(url.hostname) ||
          !/^\/hotel\/[^/]+\/[^/]+/i.test(url.pathname) || !link.getClientRects().length) continue;
      for (const value of [visible(link), link.getAttribute("aria-label"), link.getAttribute("title")]) {
        const found = candidate(value);
        if (found) return found;
      }
    }

    const label = content.match(/(?:^|\n)[ \t]*(?:property(?: name)?|accommodation(?: name)?|hotel name)[ \t]*(?::[ \t]*|\r?\n[ \t]*)([^\r\n]+)/i)?.[1];
    return candidate(label) ||
      candidate(document.title.match(/^(?:(?:your )?(?:booking|reservation|stay)|booking confirmation)\s+(?:at|for)\s+(.+?)(?:\s+[-|–]\s+Booking\.com)?$/i)?.[1]);
  }
  const address = pick(['[data-testid="property-address"]', '[data-testid="property_address"]',
    '[data-testid="hotel-address"]', '.hp_address_subtitle']);
  const rawReference = pick(['[data-testid="booking-reference-number"]',
    '[data-testid="confirmation-number"]', '[data-testid="booking-number"]']) ||
    findLine("confirmation number|booking number|booking reference");
  const reference = clean(rawReference).replace(/^(?:confirmation number|booking number|booking reference)\s*:?\s*/i, "")
    .split(/\b(?:booking\s+)?pin\b/i)[0].trim();
  const safeReference = /^[a-z0-9][a-z0-9 .-]{3,29}$/i.test(reference) && /\d/.test(reference) ? reference : "";

  function dateFields(label, selectors) {
    const node = document.querySelector(selectors);
    const text = clean(visible(node)) || clean(findLine(label));
    const datetime = node?.getAttribute("datetime") || node?.querySelector("time[datetime]")?.getAttribute("datetime") || "";
    const iso = (datetime || text).match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    const named = text.match(/\b(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})\b/i);
    const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
    let date = "";
    if (iso) date = iso[0];
    if (!date && named) {
      const month = months.indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
      if (month) date = named[3] + "-" + String(month).padStart(2, "0") + "-" + named[1].padStart(2, "0");
    }
    if (date) {
      const checked = new Date(date + "T00:00:00Z");
      if (!Number.isFinite(checked.getTime()) || checked.toISOString().slice(0, 10) !== date) date = "";
    }
    const clockPattern = /(?:^|T|\b)([01]?\d|2[0-3]):([0-5]\d)\s*(a\.?m\.?|p\.?m\.?)?/i;
    const clock = datetime.match(clockPattern) || text.match(clockPattern);
    let time = "";
    if (clock) {
      const hour = Number(clock[1]);
      const period = clock[3]?.toLowerCase()[0];
      if (!period || (hour >= 1 && hour <= 12)) {
        time = String(period ? hour % 12 + (period === "p" ? 12 : 0) : hour).padStart(2, "0") + ":" + clock[2];
      }
    }
    return {date, time};
  }

  const start = dateFields("check[ -]?in", '[data-testid="check-in-date"], [data-testid="checkin-date"]');
  const end = dateFields("check[ -]?out", '[data-testid="check-out-date"], [data-testid="checkout-date"]');
  const messages = [...document.querySelectorAll(
    '[data-testid="host-message"], [data-testid="property-message"], ' +
    '[data-testid="incoming-message"][data-sender="property"], [data-testid="incoming-message"][data-sender="host"]'
  )].map(visible).filter(Boolean);
  // Highlighted text supports conversations whose layout does not identify the sender.
  const selected = window.getSelection()?.toString().trim();
  const sensitiveLine = /^\s*(?:booking\s+)?(?:pin(?:\s+code)?|security\s+code|cvv|cvc|card\s+number|payment\s+card)\b.*$/gim;
  const notes = [...new Set(selected ? [selected] : messages)]
    .map(message => message.replace(sensitiveLine, "").trim()).filter(Boolean).join("\n\n").slice(0, 16_000);
  if (![name, address, safeReference, start.date, end.date, notes].some(Boolean)) return null;
  return {
    source: "booking",
    name: name.slice(0, 300), address: address.slice(0, 600), reference: safeReference,
    start: start.date, end: end.date, checkInTime: start.time, checkOutTime: end.time,
    bookingNotes: notes,
  };
}

function isBookingDetails(url) {
  return (url.hostname === "booking.com" || url.hostname.endsWith(".booking.com")) &&
    /(?:^|\/)(?:confirmation|my[-_]?reservations|reservations|bookings|my[-_]?bookings|messaging|messages|inbox)(?:[./_-]|$)/i.test(url.pathname);
}

async function sendPrivateCapture(result, tabId) {
  const now = Date.now();
  const records = await chrome.storage.session.get(null);
  const expired = Object.keys(records).filter(key => key.startsWith("stay-") && records[key].expires <= now);
  if (expired.length) await chrome.storage.session.remove(expired);
  const token = crypto.randomUUID();
  const key = "stay-" + token;
  const url = planner + "#booking=" + token;
  await chrome.storage.session.set({[key]: {result, expires: now + 120_000}});
  try {
    await chrome.tabs.create({url, openerTabId: tabId});
  } catch (error) {
    await chrome.storage.session.remove(key);
    throw error;
  }
}

const taking = new Set();
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.action !== "take-booking" || typeof message.token !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(message.token) || sender.frameId !== 0 ||
      (sender.url !== planner && sender.url !== planner + "#booking=" + message.token)) return;
  const key = "stay-" + message.token;
  if (taking.has(key)) {
    respond(null);
    return;
  }
  taking.add(key);
  (async () => {
    try {
      const saved = (await chrome.storage.session.get(key))[key];
      await chrome.storage.session.remove(key);
      respond(saved?.expires > Date.now() ? saved.result : null);
    } catch {
      respond(null);
    } finally {
      taking.delete(key);
    }
  })();
  return true;
});

async function setStatus(tabId, badge, description) {
  await chrome.action.setBadgeText({tabId, text: badge});
  await chrome.action.setTitle({tabId, title: description});
}

chrome.action.onClicked.addListener(async tab => {
  try {
    const url = tab.url ? new URL(tab.url) : null;
    if (!url || !supported(url)) {
      await setStatus(tab.id, "!", "Open a Booking.com, Airbnb, Expedia, Hotels.com, Vrbo or Agoda listing first.");
      return;
    }
    const privatePage = isBookingDetails(url);
    const [{result}] = await chrome.scripting.executeScript({
      target: {tabId: tab.id}, func: privatePage ? readBooking : readListing,
    });
    if (!result) {
      await setStatus(tab.id, "!", privatePage
        ? "No booking details found. Open the confirmation or highlight the host message and click again."
        : "Listing details unavailable. Wait for the full listing to load and try again.");
      return;
    }
    if (privatePage) {
      await sendPrivateCapture(result, tab.id);
      await setStatus(tab.id, "", title);
      return;
    }
    // Keep the property path and omit booking dates, tracking and account query parameters.
    url.search = "";
    url.hash = "";
    const capture = encodeURIComponent(JSON.stringify({...result, url: url.href}));
    await chrome.tabs.create({url: planner + "#stay=" + capture, openerTabId: tab.id});
    await setStatus(tab.id, "", title);
  } catch {
    await setStatus(tab.id, "!", "Could not capture this listing. Reload it and try again.");
  }
});

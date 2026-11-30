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
    const [{result}] = await chrome.scripting.executeScript({target: {tabId: tab.id}, func: readListing});
    if (!result) {
      await setStatus(tab.id, "!", "Listing details unavailable. Wait for the full listing to load and try again.");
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

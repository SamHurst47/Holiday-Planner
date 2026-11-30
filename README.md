# Holiday Planner

Plan door-to-door trips, keep booking details together and share itineraries by email. The planner runs locally on your Mac and saves trips to a local SQLite database.

## Run on macOS

1. Clone your GitHub repository or choose **Code → Download ZIP** on GitHub and extract it.
2. Open **Terminal**, type `cd ` with a space at the end, then drag the folder containing `server.py` into Terminal and press Return.
3. Run:

   ```bash
   python3 server.py
   ```

4. Open [http://127.0.0.1:8765](http://127.0.0.1:8765) in Safari or Chrome if it doesn’t open automatically.

If `python3` is missing, install [Python for macOS](https://www.python.org/downloads/macos/) and try again. No extra Python packages are needed.

Keep Terminal open while you use the planner. Press **Control+C** to stop it.

## Trips and cover photos

The home page shows a card for each trip. Click **New trip** to add one or select a card to open its itinerary. Use **All trips** to return to the gallery.

In **New trip** or **Edit trip**, enter a destination and use **Find a photo on Google Images**. Pick an image you can use. Paste its direct image address for an online cover, or download the image and choose it as a file so the cover is saved locally and works offline. Photos chosen as files are resized before saving.

## Build a door-to-door itinerary

- The timeline opens with the trip start date and **Start at home**. Set the date when creating or editing the trip. In **Edit trip**, you can set a private home location, a departure time and an optional return-home stage.
- Use **Add** to choose **Travel**, **Activity**, **Stay** or **Other**. Under **Travel**, choose a flight or another transport mode, such as a train, drive, ferry, taxi or airport stop. Set a start and optional arrival time, with places for each end of a journey. Add as many legs or connections as you need.
- **Travel → Flight** records the flight number, airline, airports and the local date and time at each airport. Enter the actual arrival date for overnight flights and flights crossing the International Date Line. The timeline sorts local calendar dates and times.
- **Stay** adds accommodation, a map link and check-in and check-out times. Dated check-ins and check-outs appear in the timeline.
- Stages, flights and stays have a private booking reference and a place to paste confirmation text. Expand **Booking details** to see them, or edit the stage to make changes. These fields and the private home location are excluded from shared exports. Use the separate shared notes field for information recipients should see.

Existing trips, activities, flight entries and accommodation continue to open in the new layout.

## Import a Flighty flight and map a journey

In **Add → Travel → Flight**, expand **Paste a Flighty export**, paste the Flighty share text, and select **Use flight details**. Review the airport codes, local departure and arrival times and dates before saving. UK-style dates are read as day/month/year. If the arrival date is ambiguous, the form leaves it blank. Statuses reflect the pasted export. The Flighty updates link stays in your local planner.

For ground transport, enter **From** and **To** as place names. Expand **Exact route addresses** to add street, town, region, postcode and country for each endpoint. Select **Open route map** on the timeline to open directions in Google Maps. Shared itineraries use the From and To names and omit the exact address fields. Avoid entering a private address in the shared place-name fields.

For flights, enter each airport's three-letter code or select a suggestion that includes it. **Open flight map** shows the route between the airports on Great Circle Mapper. Map links open online. The itinerary and saved addresses remain available offline.

## Import accommodation

Paste a public listing URL into **Add → Stay**, then click **Import listing details**. When the listing exposes the data, the planner copies the name, address and coordinates into the form. Review the result before saving.

Supported providers include Booking.com, Airbnb, Expedia, Hotels.com, Vrbo and Agoda. Import requires internet. If a provider such as Booking.com asks for browser verification, use **Open listing**. Copy the property name and address, then paste them into **Paste listing details** with the name on the first line and the address below it. Click **Use pasted details** to fill the form. For example, the Eldá Guesthouse listing shows:

```
Eldá Guesthouse
Helluhraun 9, 660 Myvatn, Iceland
```

## Capture an open listing in Chrome on your Mac

The included Chrome extension reads the open listing and opens the stay editor in Holiday Planner with the details filled in. It runs when you click its toolbar button and uses the page Chrome has already loaded.

1. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension` folder from this repository. Use Chrome’s Extensions menu to pin **Holiday Planner – Capture stay** to the toolbar.
3. Start the planner with `python3 server.py` at its default address, `http://127.0.0.1:8765`.
4. Open a property listing, wait for the name and address to appear, then click the extension icon once.
5. Check the trip, name and address, then click **Save**. To pick another trip, close the form, select the intended trip and click **Review stay**.

The extension copies the property link without its query parameters, plus the name, address and coordinates where available. Some providers only publish an approximate location. If the extension shows **!**, hover over its icon for details. This extension is for Chrome. On Safari, use **Paste listing details**.

## Capture a confirmed Booking.com stay or host message

1. In Chrome, open `chrome://extensions` and click **Reload** on the unpacked Holiday Planner extension after updating the repo.
2. Sign in to Booking.com in Chrome and open the individual confirmation or message conversation. For a message, highlight just the host text you want to save if the extension cannot identify it automatically.
3. Click the capture icon. The planner opens a review form with any booking reference, check-in and check-out details or host text it found on the page. Choose **New stay** or select an existing stay to add to.
4. Check the fields, remove any sensitive information you don't need and click **Save**.

The extension works from the page you open. It does not fetch your inbox or save changes to Booking.com. It does not import the account-page link. Booking references and host notes go into the private fields and are left out of shared itineraries. Page layouts and languages vary, so missing details may need to be selected or pasted manually.

## Share an itinerary

- **Email itinerary** opens a draft in your default email app. For longer itineraries, attach the HTML file the planner downloads.
- **Download itinerary** saves a standalone HTML copy the recipient can open offline.
- **Print / PDF** opens the print dialog. Choose **Save as PDF** for a PDF attachment.

All three include flights, activities and stays.

## Local data and GitHub

On your Mac, the planner stores editable trips in `~/.holiday-planner/trips.sqlite3`. Keep a copy of this file while the server is stopped to back up your trips. GitHub stores the source code and your database stays outside the repo.

When you first launch this version with a new database, use the same browser profile and address as before. The planner copies any trips saved there into SQLite and leaves the old browser copy in place. Changes after migration are saved to SQLite.

GitHub Pages can serve the browser-only interface and that version saves to its own browser storage. Use the local server for SQLite storage and listing imports.

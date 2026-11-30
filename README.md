# Holiday Planner

Plan holidays day by day, save accommodation details and share itineraries by email. The planner runs locally on your Mac and saves trips to a local SQLite database.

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

## Build an itinerary

- Use **New trip** to set the destination and dates. **Add plan** adds day-by-day activities and journeys.
- **Add stay** records the name, address, check-in and check-out, and optional map coordinates. The saved address is readable offline. **Open map** needs internet.
- **Add flight** records the flight number, airline, departure and arrival airports, and the local date and time at each airport. Enter the actual arrival date for overnight flights or flights crossing the International Date Line.
- Destination, location and airport fields suggest common places offline and remember locations from saved trips. Suggestions use a limited built-in list of cities, regions and airports plus country names. You can type any place, region or country yourself.

## Import accommodation

Paste a public listing URL into **Add stay**, then click **Import listing details**. When the listing exposes the data, the planner copies the name, address and coordinates into the form. Review the result before saving.

Supported providers include Booking.com, Airbnb, Expedia, Hotels.com, Vrbo and Agoda. Import requires internet. If a provider such as Booking.com asks for browser verification, use **Open listing**. Copy the property name and address, then paste them into **Paste listing details** with the name on the first line and the address below it. Click **Use pasted details** to fill the form. For example, the Eldá Guesthouse listing shows:

```
Eldá Guesthouse
Helluhraun 9, 660 Myvatn, Iceland
```

## Capture an open listing in Chrome on your Mac

The included Chrome extension reads the open listing and opens **Add stay** in Holiday Planner with the details filled in. It runs when you click its toolbar button and uses the page Chrome has already loaded.

1. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension` folder from this repository. Use Chrome’s Extensions menu to pin **Holiday Planner – Capture stay** to the toolbar.
3. Start the planner with `python3 server.py` at its default address, `http://127.0.0.1:8765`.
4. Open a property listing, wait for the name and address to appear, then click the extension icon once.
5. Check the trip, name and address, then click **Save**. To pick another trip, close the form, select the intended trip and click **Review stay**.

The extension copies the property link without its query parameters, plus the name, address and coordinates where available. Some providers only publish an approximate location. If the extension shows **!**, hover over its icon for details. This extension is for Chrome. On Safari, use **Paste listing details**.

## Share an itinerary

- **Email itinerary** opens a draft in your default email app. For longer itineraries, attach the HTML file the planner downloads.
- **Download itinerary** saves a standalone HTML copy the recipient can open offline.
- **Print / PDF** opens the print dialog. Choose **Save as PDF** for a PDF attachment.

All three include flights, activities and stays.

## Local data and GitHub

On your Mac, the planner stores editable trips in `~/.holiday-planner/trips.sqlite3`. Keep a copy of this file while the server is stopped to back up your trips. GitHub stores the source code and your database stays outside the repo.

When you first launch this version with a new database, use the same browser profile and address as before. The planner copies any trips saved there into SQLite and leaves the old browser copy in place. Changes after migration are saved to SQLite.

GitHub Pages can serve the browser-only interface and that version saves to its own browser storage. Use the local server for SQLite storage and listing imports.

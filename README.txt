# Holiday Planner

Plan holidays day by day, save accommodation details and share itineraries by email. The planner runs locally on your Mac and saves trips in your browser.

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

## Add a trip and accommodation

Use **New trip** to create an itinerary, then **Add plan** to add activities and journeys. Use **Add stay** to enter accommodation manually or paste a public listing URL and select **Import listing details**.

Import supports Booking.com, Airbnb, Expedia, Hotels.com, Vrbo and Agoda when the listing makes its details available. Check the imported address before saving. If the site blocks the import or only shows an approximate location, enter the address or area yourself.

Planning and viewing saved addresses work offline. Listing imports and interactive map links need internet.

## Share an itinerary

- **Email itinerary** opens a draft in your default email app. Review it and send it when online. For longer itineraries, attach the HTML file the planner downloads.
- **Download itinerary** saves a standalone HTML copy the recipient can open offline.
- **Print / PDF** opens the print dialog. Choose **Save as PDF** to make a PDF attachment.

## GitHub and saved trips

Keep `index.html`, `server.py` and `README.txt` in the root of your GitHub repository. GitHub stores the source code. Your editable trips are saved in your browser profile at `http://127.0.0.1:8765`. Keep using the same address and profile. Clearing site data removes the saved trips.

GitHub Pages can serve the browser-only interface. Run the local Python server on your Mac to import accommodation listings.

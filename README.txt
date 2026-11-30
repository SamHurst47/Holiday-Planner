HOLIDAY PLANNER

1. Extract the ZIP into a folder.
2. Open a terminal in that folder and run python3 server.py
   On Windows with the Python launcher, run py server.py
3. Open http://127.0.0.1:8765 if your browser does not open automatically.
   Keep the terminal open while you use the planner. Stop it with Ctrl+C.

Create a trip, then add plans and accommodation. Trips are saved in the
browser profile at this address. Keep using the same address and profile.
Clearing browser site data removes editable trips.

To import accommodation, paste a public listing URL in Add stay and select
Import listing details. Booking.com, Airbnb, Expedia, Hotels.com, Vrbo and
Agoda are supported when listing data is publicly accessible. Imports need
internet. Login-only pages or sites blocking automatic access may require
manual entry. Verify imported addresses before using them. Some listings
only publish an approximate location. The saved address remains visible
offline. Opening an interactive map needs internet.

Email itinerary opens your default email app. Review the draft and send it
yourself. For longer itineraries the planner downloads an HTML copy to attach.
You can also send a PDF using Print / PDF and your browser's Save as PDF option.
The HTML download is readable offline on another device and is a snapshot.

GITHUB

Put index.html, server.py and README.txt in the root of your GitHub
repository. Clone or download the repository to run it on another computer.
Python 3 is the only runtime dependency. You do not need to install packages.

GitHub Pages can optionally serve the browser-only interface, but public
listing import requires the local Python server. Each browser profile and
site address keeps its own trip data. Git tracks the code, and your editable
trips remain in your browser. Your trip data does not sync via GitHub.

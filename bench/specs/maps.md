# Maps

The app shows a map with a search field, a list of places, and a card for the selected place, across two screens: Places and Place detail. When the network is unavailable, the map shows Apple's map tiles only as a blank canvas, so the tests check identifiers and never the tiles.

## Fixtures

There are 12 places, numbered 0 to 11 in this order:

| i   | Name              | Category | Latitude | Longitude | Address                 |
| --- | ----------------- | -------- | -------- | --------- | ----------------------- |
| 0   | Riverside Cafe    | Food     | 37.7749  | -122.4194 | 100 Riverside Way       |
| 1   | Northgate Library | Culture  | 37.7790  | -122.4150 | 200 Northgate Road      |
| 2   | Harbor Bakery     | Food     | 37.7810  | -122.4080 | 300 Harbor Street       |
| 3   | Old Mill Park     | Outdoors | 37.7700  | -122.4300 | 400 Mill Lane           |
| 4   | Summit Bookshop   | Shopping | 37.7650  | -122.4250 | 500 Summit Avenue       |
| 5   | Cedar Pharmacy    | Health   | 37.7720  | -122.4120 | 600 Cedar Court         |
| 6   | Lantern Ramen     | Food     | 37.7760  | -122.4040 | 700 Lantern Alley       |
| 7   | Pier Ten Gym      | Fitness  | 37.8000  | -122.4000 | 800 Pier Road           |
| 8   | Quarry Lake       | Outdoors | 37.7600  | -122.4400 | 900 Quarry Drive        |
| 9   | Eastside Market   | Shopping | 37.7680  | -122.4010 | 1000 Eastside Boulevard |
| 10  | Birch Museum      | Culture  | 37.7830  | -122.4270 | 1100 Birch Street       |
| 11  | Station Bike Shop | Shopping | 37.7740  | -122.4330 | 1200 Station Plaza      |

## Identifiers

- `maps.map`: the map view.
- `maps.search`: the search field, which filters the list to the places whose names contain the typed text, ignoring case.
- `maps.place.<i>`: the list row for place `i`, whose label is the place's name; selecting a row selects that place, and the card then shows it.
- `maps.card.name`, `maps.card.category`: the selected place's name and category.
- `maps.card.open`: opens the detail screen for the selected place.
- `maps.detail.name`, `maps.detail.address`: the detail screen's name and address.
- `maps.detail.close`: returns to the Places screen, where the selection is still in place.

Map pins are not tested, so implementations may show them however they like.

## Acceptance tests

**MAPS-1: the first screen.** `maps.map` exists, `maps.place.0` reads "Riverside Cafe", and `maps.place.11` reads "Station Bike Shop".

**MAPS-2: search.** Type "lib" into `maps.search` and check that `maps.place.0` doesn't exist and that only `maps.place.1` exists and reads "Northgate Library".

**MAPS-3: selection.** Clear the search, tap `maps.place.4`, and check that `maps.card.name` reads "Summit Bookshop" and `maps.card.category` reads "Shopping".

**MAPS-4: detail.** With place 4 selected, tap `maps.card.open` and check that `maps.detail.name` reads "Summit Bookshop" and `maps.detail.address` reads "500 Summit Avenue", then tap `maps.detail.close` and check that `maps.card.name` still reads "Summit Bookshop".

**MAPS-5: an empty search.** After you type "zzz" into `maps.search` and check that no `maps.place.<i>` element exists, clear the search and check that `maps.place.11` exists again.

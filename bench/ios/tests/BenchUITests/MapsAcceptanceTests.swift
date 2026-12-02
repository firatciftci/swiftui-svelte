import XCTest

final class MapsAcceptanceTests: BenchTestCase {
    func testMaps1ShowsTheMapAndThePlaces() {
        expectElement("maps.map")
        expectLabel("maps.place.0", "Riverside Cafe")
        expectLabel("maps.place.11", "Station Bike Shop")
    }

    func testMaps2FiltersByName() {
        type("lib", into: "maps.search")
        expectAbsent("maps.place.0")
        expectLabel("maps.place.1", "Northgate Library")
    }

    func testMaps3SelectsAPlace() {
        replaceText(in: "maps.search", with: "")
        tap("maps.place.4")
        expectLabel("maps.card.name", "Summit Bookshop")
        expectLabel("maps.card.category", "Shopping")
    }

    func testMaps4ShowsThePlaceDetail() {
        replaceText(in: "maps.search", with: "")
        tap("maps.place.4")
        tap("maps.card.open")
        expectLabel("maps.detail.name", "Summit Bookshop")
        expectLabel("maps.detail.address", "500 Summit Avenue")
        tap("maps.detail.close")
        expectLabel("maps.card.name", "Summit Bookshop")
    }

    func testMaps5ShowsNothingForAnEmptySearch() {
        type("zzz", into: "maps.search")
        expectAbsent("maps.place.11")
        replaceText(in: "maps.search", with: "")
        expectElement("maps.place.11")
    }
}

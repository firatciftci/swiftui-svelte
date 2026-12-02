import Foundation
import Testing

@testable import SvelteNative
@testable import SvelteNativeMaps

@MainActor
struct MapsTests {
    private func elements(_ children: Array<(String, [String: JSONValue])>) throws -> Array<NativeElement> {
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try "".write(to: url, atomically: true, encoding: .utf8)
        let map = Node(id: 1, kind: .element, name: "mapview", text: "")
        map.children = children.enumerated().map { index, child in
            let node = Node(id: index + 2, kind: .element, name: child.0, text: "")
            node.setOwnAttributes(child.1)
            return node
        }
        return NativeElement(node: map, runtime: SvelteRuntime(source: .bundle(url))).elements
    }

    @Test func registersTheMapAndItsMarkers() {
        #expect(SvelteMaps.components.map(\.name) == ["mapview", "mapmarker"])
    }

    @Test func turnsChildElementsIntoMarkersAndReportsTheRest() throws {
        let reading = MapMarker.read(
            try elements([
                ("mapmarker", ["title": "Tokyo", "latitude": 35.68, "longitude": 139.65, "symbol": "star.fill"]),
                ("mapmarker", ["title": "Nowhere"]),
                ("span", [:]),
                ("mapmarker", ["latitude": 41.01, "longitude": 28.98]),
            ]))
        #expect(reading.markers.map(\.title) == ["Tokyo", ""])
        #expect(reading.markers.map(\.coordinate.latitude) == [35.68, 41.01])
        #expect(reading.markers.map(\.symbol) == ["star.fill", nil])
        #expect(reading.problems.count == 2)
    }

    @Test func leavesTheCameraWhereTheMapReportedIt() {
        let shown = MapRegion(latitude: 35.6, longitude: 139.7, span: 0.2)
        let echo = MapRegion(latitude: 35.6, longitude: 139.7, span: 0.2)
        #expect(!MapRegion.moves(from: MapRegion(latitude: 35.68, longitude: 139.65, span: 0.2), to: echo, showing: shown))
    }

    @Test func keepsThePersonsZoomWhenOnlyTheCenterComesBack() {
        let shown = MapRegion(latitude: 35.6, longitude: 139.7, span: 0.4)
        let old = MapRegion(latitude: 35.68, longitude: 139.65, span: 0.05)
        let new = MapRegion(latitude: 35.6, longitude: 139.7, span: 0.05)
        #expect(!MapRegion.moves(from: old, to: new, showing: shown))
    }

    @Test func movesTheCameraToANewCenterOrSpan() {
        let shown = MapRegion(latitude: 35.6, longitude: 139.7, span: 0.2)
        let old = MapRegion(latitude: 35.6, longitude: 139.7, span: 0.2)
        #expect(MapRegion.moves(from: old, to: MapRegion(latitude: 41.01, longitude: 28.98, span: 0.2), showing: shown))
        #expect(MapRegion.moves(from: old, to: MapRegion(latitude: 35.6, longitude: 139.7, span: 0.05), showing: shown))
        #expect(MapRegion.moves(from: nil, to: old, showing: nil))
    }

    @Test func reportsTheRegionWithItsCenterAndSpans() throws {
        let region = MapRegion(latitude: 1, longitude: 2, span: 0.5)
        let json = try JSONDecoder().decode(JSONValue.self, from: JSONEncoder().encode(region))
        #expect(json == ["latitude": 1, "longitude": 2, "latitudeDelta": 0.5, "longitudeDelta": 0.5])
    }
}

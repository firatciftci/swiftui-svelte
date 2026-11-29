import Testing

@testable import SvelteSwiftUI

struct ZoomTests {
    @Test func readsTheSourceIDAsAStringOrANumber() {
        #expect(Zoom.sourceID(.string("card-3")) == "card-3")
        #expect(Zoom.sourceID(.number(3)) == "3")
        #expect(Zoom.sourceID(.string("")) == nil)
        #expect(Zoom.sourceID(.bool(true)) == nil)
        #expect(Zoom.sourceID(nil) == nil)
    }

    @Test func zoomsADestinationFromTheSourceItNames() {
        #expect(Zoom.destinationID(.object(["zoom": .string("card-3")])) == "card-3")
        #expect(Zoom.destinationID(.object(["zoom": .number(3)])) == Zoom.sourceID(.number(3)))
        #expect(Zoom.destinationID(.string("zoom")) == nil)
        #expect(Zoom.destinationID(.object([:])) == nil)
    }
}

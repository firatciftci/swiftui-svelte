import SwiftUI
import Testing

@testable import SvelteNative

struct ReservedRegionsTests {
    @Test func describesEachRegionForJavaScript() {
        let fold = ReservedArea(
            kind: "division", frame: CGRect(x: 0, y: 450.333_33, width: 669, height: 20),
            margins: EdgeInsets(top: 4, leading: 0, bottom: 4, trailing: 0),
            isActive: true)
        #expect(
            fold.json
                == [
                    "kind": "division", "active": true, "x": 0, "y": 450.33, "width": 669, "height": 20,
                    "margins": ["top": 4, "leading": 0, "bottom": 4, "trailing": 0],
                ])
        #expect(ReservedArea.json([]) == .array([]))
        #expect(ReservedArea.json([fold]) == .array([fold.json]))
    }

    @Test func keepsOnlyTheRegionsThatOverlapTheView() {
        let camera = ReservedArea(
            kind: "occlusion", frame: CGRect(x: 400, y: -121, width: 37, height: 37), margins: EdgeInsets(), isActive: true)
        let fold = ReservedArea(
            kind: "division", frame: CGRect(x: 0, y: 300, width: 382, height: 20), margins: EdgeInsets(), isActive: true)
        let edge = ReservedArea(
            kind: "occlusion", frame: CGRect(x: 382, y: 0, width: 84, height: 170), margins: EdgeInsets(), isActive: false)
        #expect(ReservedArea.overlapping([camera, fold, edge], size: CGSize(width: 382, height: 600)) == [fold])
        #expect(ReservedArea.overlapping([camera, fold], size: CGSize(width: 450, height: 600)) == [fold])
        #expect(ReservedArea.overlapping([camera], size: .zero).isEmpty)
    }

    @Test func measuresOnlyElementsThatListen() {
        #expect(ModifierSet(attribute: "listens", value: .array([.string("reservedregionschange")])).contains(.resizing))
        let node = Node(id: 0, kind: .element, name: "sn:column", text: "")
        node.setOwnAttribute("listens", .array([.string("reservedregionschange")]))
        #expect(node.listens(to: "reservedregionschange"))
        #expect(!node.listens(to: "resize"))
    }

    @Test func movesRegionsFromTheFullScreenIntoTheSafeArea() {
        let island = ReservedArea(
            kind: "occlusion", frame: CGRect(x: 140, y: 11, width: 125, height: 37), margins: EdgeInsets(), isActive: true)
        let moved = island.moved(by: EdgeInsets(top: 62, leading: 0, bottom: 34, trailing: 0))
        #expect(moved.frame == CGRect(x: 140, y: -51, width: 125, height: 37))
        #expect(moved.kind == "occlusion")
        #expect(moved.isActive)
        #expect(island.moved(by: EdgeInsets(top: 0, leading: 59, bottom: 0, trailing: 59)).frame.minX == 81)
    }

    @Test func putsTheRootViewsRegionsInTheEnvironment() {
        var snapshot = EnvironmentSnapshot()
        #expect(snapshot.dictionary["reservedRegions"] == .array([]))
        let island = ReservedArea(
            kind: "occlusion", frame: CGRect(x: 133, y: 11, width: 127, height: 37), margins: EdgeInsets(), isActive: true)
        snapshot.reservedRegions = [island]
        #expect(snapshot.dictionary["reservedRegions"] == .array([island.json]))
        #expect(snapshot != EnvironmentSnapshot())
    }
}

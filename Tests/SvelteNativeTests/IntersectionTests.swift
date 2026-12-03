import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
struct IntersectionTests {
    @Test func growsTheRootByPixelAndPercentMargins() {
        let config = Intersection.Config(["thresholds": [0, 0.5], "margin": [[10, false], [5, true], [0, false], [0, false]]])
        #expect(config.thresholds == [0, 0.5])
        #expect(config.expanded(CGRect(x: 0, y: 100, width: 200, height: 400)) == CGRect(x: 0, y: 90, width: 210, height: 410))
    }

    @Test func measuresTheShareOfTheElementInsideTheRoot() {
        let root = CGRect(x: 0, y: 0, width: 100, height: 100)
        let half = Intersection.Measure(frame: CGRect(x: 0, y: 50, width: 100, height: 100), root: root)
        #expect(half.ratio == 0.5)
        #expect(Intersection.Config(["thresholds": [0, 0.5, 1]]).key(half) == 2)
        let outside = Intersection.Measure(frame: CGRect(x: 0, y: 200, width: 100, height: 100), root: root)
        #expect(outside.visible == nil && outside.ratio == 0)
        #expect(Intersection.Config(["thresholds": [0]]).key(outside) == -1)
        let edge = Intersection.Measure(frame: CGRect(x: 0, y: 100, width: 100, height: 100), root: root)
        #expect(edge.visible != nil && edge.ratio == 0)
        let empty = Intersection.Measure(frame: CGRect(x: 10, y: 10, width: 0, height: 0), root: root)
        #expect(empty.ratio == 1)
        #expect(Intersection.Measure(frame: root, root: nil).ratio == 1)
    }

    @Test func readsNoConfigsWithoutTheAttribute() {
        #expect(Intersection.configs(nil).isEmpty)
        #expect(Intersection.Config(["thresholds": []]).thresholds == [0])
    }
}

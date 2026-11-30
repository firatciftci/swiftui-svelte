import SwiftUI
import Testing

@testable import SvelteSwiftUI

struct HingeTests {
    @Test func namesEachHingeStatus() {
        #expect(Hinge(status: 0, radians: 0).status == "unknown")
        #expect(Hinge(status: 1, radians: 0).status == "closed")
        #expect(Hinge(status: 2, radians: 1).status == "partiallyOpen")
        #expect(Hinge(status: 3, radians: .pi).status == "fullyOpen")
        #expect(Hinge(status: 7, radians: 0).status == "unknown")
    }

    @Test func reportsTheAngleInDegrees() {
        #expect(Hinge(status: 2, radians: .pi / 2).json == ["status": "partiallyOpen", "angle": 90])
        #expect(Hinge(status: 2, radians: 1).json == ["status": "partiallyOpen", "angle": 57.3])
        #expect(Hinge(status: 3, radians: .pi).json == ["status": "fullyOpen", "angle": 180])
    }

    @Test func sendsNoHingeUntilTheDeviceReportsOne() {
        var snapshot = EnvironmentSnapshot()
        #expect(snapshot.dictionary["hinge"] == .null)
        snapshot.hinge = Hinge(status: 1, radians: 0)
        #expect(snapshot.dictionary["hinge"] == ["status": "closed", "angle": 0])
    }
}

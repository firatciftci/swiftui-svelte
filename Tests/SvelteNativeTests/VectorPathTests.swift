import SwiftUI
import Testing

@testable import SvelteNative

struct VectorPathTests {
    private static let heart = #"""
        {"viewBox":[0,0,24,24],"shapes":[{"d":"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z","fill":"none","stroke":"currentColor","strokeWidth":2,"lineCap":"round","lineJoin":"round","fillRule":"nonzero","opacity":1,"transform":[1,0,0,1,0,0]}]}
        """#

    private func bounds(_ data: String) -> CGRect {
        SVGPath.parse(data).boundingRect
    }

    private func elementCount(_ data: String) -> Int {
        var count = 0
        SVGPath.parse(data).cgPath.applyWithBlock { _ in count += 1 }
        return count
    }

    private func expectClose(_ rect: CGRect, _ expected: CGRect, sourceLocation: SourceLocation = #_sourceLocation) {
        let values = [rect.minX, rect.minY, rect.width, rect.height]
        let wanted = [expected.minX, expected.minY, expected.width, expected.height]
        for (value, target) in zip(values, wanted) {
            #expect(abs(value - target) < 0.01, "\(rect) is not \(expected)", sourceLocation: sourceLocation)
        }
    }

    @Test func drawsAbsoluteLinesAndCloses() {
        expectClose(bounds("M0 0 H10 V10 Z"), CGRect(x: 0, y: 0, width: 10, height: 10))
        #expect(elementCount("M0 0 H10 V10 Z") == 4)
    }

    @Test func drawsRelativeLines() {
        expectClose(bounds("m5 5 h10 v10 h-10 z"), CGRect(x: 5, y: 5, width: 10, height: 10))
        expectClose(bounds("M10 10 l5 0 l0 5"), CGRect(x: 10, y: 10, width: 5, height: 5))
    }

    @Test func repeatsImplicitCommands() {
        expectClose(bounds("M0 0 10 0 10 10"), CGRect(x: 0, y: 0, width: 10, height: 10))
        #expect(elementCount("M0 0 10 0 10 10") == 3)
        #expect(elementCount("M0 0 l10 0 0 10 0 -10") == 4)
        #expect(elementCount("M0 0 L10 0 10 10 Z") == 4)
    }

    @Test func reflectsSmoothCurveControlPoints() {
        expectClose(bounds("M0 0 S10 10 10 0"), CGRect(x: 0, y: 0, width: 10, height: 40.0 / 9))
        expectClose(bounds("M0 0 Q0 10 10 0 T20 0"), CGRect(x: 0, y: -5, width: 20, height: 10))
        expectClose(bounds("M0 0 Q0 10 10 0 t10 0"), CGRect(x: 0, y: -5, width: 20, height: 10))
    }

    @Test func convertsArcsToCurvesWithTheExpectedEndpoint() throws {
        let arc = SVGPath.parse("M0 0 A10 10 0 0 1 10 10")
        let endpoint = try #require(arc.currentPoint)
        #expect(abs(endpoint.x - 10) < 0.01 && abs(endpoint.y - 10) < 0.01)
        expectClose(arc.boundingRect, CGRect(x: 0, y: 0, width: 10, height: 10))
    }

    @Test func parsesCompactArcFlags() throws {
        let compact = SVGPath.parse("M0 0a1 1 0 011 1")
        let spaced = SVGPath.parse("M0 0 A1 1 0 0 1 1 1")
        let endpoint = try #require(compact.currentPoint)
        #expect(abs(endpoint.x - 1) < 0.01 && abs(endpoint.y - 1) < 0.01)
        expectClose(compact.boundingRect, spaced.boundingRect)
        #expect(elementCount("M0 0a1 1 0 011 1") == elementCount("M0 0 A1 1 0 0 1 1 1"))
    }

    @Test func scalesUndersizedArcRadiiToAHalfCircle() {
        expectClose(bounds("M0 0 A1 1 0 0 1 10 0"), CGRect(x: 0, y: -5, width: 10, height: 5))
    }

    @Test func drawsZeroRadiusArcsAsLines() {
        expectClose(bounds("M0 0 A0 5 0 0 1 10 0"), CGRect(x: 0, y: 0, width: 10, height: 0))
    }

    @Test func parsesCompactNumbers() {
        expectClose(bounds("M1.5.5L3 3"), CGRect(x: 1.5, y: 0.5, width: 1.5, height: 2.5))
        expectClose(bounds("M0 0L-1e-3 2"), CGRect(x: -0.001, y: 0, width: 0.001, height: 2))
    }

    @Test func stopsAtMalformedInputAndKeepsThePartialPath() {
        expectClose(bounds("M0 0 L10 10 X 50 50"), CGRect(x: 0, y: 0, width: 10, height: 10))
        expectClose(bounds("M0 0 L10 10 L"), CGRect(x: 0, y: 0, width: 10, height: 10))
        #expect(elementCount("M0 0 A1 1 0 0") == 1)
        #expect(elementCount("M0 0 Z 5 5") == 2)
        #expect(elementCount("M0 0 L1e400 5") == 1)
        #expect(SVGPath.parse("1 2 L3 3").isEmpty)
        #expect(SVGPath.parse("").isEmpty)
    }

    @Test func survivesDegenerateArcs() {
        _ = SVGPath.parse("M0 0 A1e300 1e-300 0 1 1 5 5")
        _ = SVGPath.parse("M0 0 A1e-300 1e-300 0 1 1 5 5")
        _ = SVGPath.parse("M0 0 A10 10 0 0 1 0 0")
    }

    @Test func decodesALucideStyleHeartAndRoundTripsIt() throws {
        let icon = try #require(VectorIcon.decode(Self.heart))
        #expect(icon.viewBox == [0, 0, 24, 24])
        #expect(icon.shapes.count == 1)
        #expect(icon.shapes[0].stroke == "currentColor")
        #expect(icon.shapes[0].strokeWidth == 2)
        #expect(icon.shapes[0].lineCap == "round")
        let data = try JSONEncoder().encode(icon)
        let json = try #require(String(bytes: data, encoding: .utf8))
        #expect(VectorIcon.decode(json) == icon)
    }

    @Test func rejectsMalformedIconJSON() {
        #expect(VectorIcon.decode("{") == nil)
        #expect(VectorIcon.decode(#"{"viewBox":[0,0,24],"shapes":[]}"#) == nil)
        #expect(VectorIcon.decode(#"{"viewBox":[0,0,0,24],"shapes":[]}"#) == nil)
        #expect(
            VectorIcon.decode(
                #"{"viewBox":[0,0,24,24],"shapes":[{"d":"M0 0","fill":"none","stroke":"none","strokeWidth":1,"lineCap":"butt","lineJoin":"miter","fillRule":"nonzero","opacity":1,"transform":[1,0,0,1]}]}"#
            ) == nil)
    }

    @Test func decodesOpacityAndFlipsTransformsHorizontally() throws {
        let json =
            #"{"viewBox":[0,0,24,24],"shapes":[{"d":"M2 2 H6 V4 H2 Z","fill":"currentColor","stroke":"none","strokeWidth":1,"lineCap":"butt","lineJoin":"miter","fillRule":"nonzero","opacity":0.4,"transform":[-1,0,0,1,24,0]}]}"#
        let icon = try #require(VectorIcon.decode(json))
        let shape = icon.shapes[0]
        #expect(shape.opacity == 0.4)
        expectClose(SVGPath.parse(shape.d).applying(shape.matrix).boundingRect, CGRect(x: 18, y: 2, width: 4, height: 2))
    }

    @Test func fitsTheViewBoxIntoASquareKeepingItsAspectRatio() {
        let viewBox = CGRect(x: 0, y: 0, width: 24, height: 12)
        let rect = CGRect(x: 0, y: 0, width: 48, height: 48)
        #expect(VectorIcon.scale(viewBox, in: rect) == 2)
        let shape = SVGShape(path: SVGPath.parse("M0 0 H24 V12 H0 Z"), viewBox: viewBox)
        expectClose(shape.path(in: rect).boundingRect, CGRect(x: 0, y: 12, width: 48, height: 24))
    }
}

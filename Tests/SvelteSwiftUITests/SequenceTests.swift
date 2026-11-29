import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct SequenceTests {
    private func step(_ fields: [String: JSONValue]) -> JSONValue { .object(fields) }

    @Test func readsTheEffectsOfEachStep() {
        #expect(EffectValues([:]) == EffectValues())
        let values = EffectValues(["scale": .number(1.2), "x": .number(-4), "opacity": .number(0.5)])
        #expect(values?.scale == 1.2 && values?.x == -4 && values?.opacity == 0.5 && values?.rotation == 0 && values?.brightness == 0)
        #expect(EffectValues(["scal": .number(1.2)]) == nil)
        #expect(EffectValues(["scale": .string("big")]) == nil)
    }

    @Test func loopsAnArrayOfPhasesAndRunsAnObjectOnTrigger() throws {
        let looping = try #require(
            PhaseSpec(.array([step(["scale": .number(1)]), step(["scale": .number(1.1), "animation": .string("bouncy")]), step([:])])))
        #expect(looping.trigger == nil)
        #expect(looping.steps.map(\.values.scale) == [1, 1.1, 1])
        #expect(looping.steps.map(\.curve?.kind) == [nil, .bouncy, nil])
        let triggered = try #require(
            PhaseSpec(.object(["steps": .array([step([:]), step(["y": .number(-8)])]), "trigger": .number(3)])))
        #expect(triggered.trigger == .number(3))
        #expect(triggered.steps.map(\.values.y) == [0, -8])
    }

    @Test func rejectsPhasesThatCantAnimate() {
        #expect(PhaseSpec(nil) == nil)
        #expect(PhaseSpec(.array([step(["scale": .number(2)])])) == nil)
        #expect(PhaseSpec(.array([step([:]), .number(1)])) == nil)
        #expect(PhaseSpec(.array([step([:]), step(["spin": .number(1)])])) == nil)
        #expect(PhaseSpec(.array([step([:]), step(["animation": .string("wobbly")])])) == nil)
        #expect(PhaseSpec(.object(["trigger": .number(1)])) == nil)
    }

    @Test func readsKeyframeTracksInMilliseconds() throws {
        let spec = try #require(
            KeyframeSpec(
                .object([
                    "scale": .array([
                        .object(["value": .number(1.5), "duration": .number(200), "curve": .string("linear")]),
                        .object(["value": .number(1), "duration": .number(200)]),
                    ]),
                    "x": .array([.object(["value": .number(10), "duration": .number(0), "curve": .string("move")])]),
                    "trigger": .string("tap"),
                ])))
        #expect(spec.trigger == .string("tap"))
        #expect(spec.tracks["scale"] == [.init(value: 1.5, duration: 0.2, curve: .linear), .init(value: 1, duration: 0.2, curve: .cubic)])
        #expect(spec.tracks["x"] == [.init(value: 10, duration: 0, curve: .move)])
    }

    @Test func rejectsKeyframesThatCantAnimate() {
        #expect(KeyframeSpec(nil) == nil)
        #expect(KeyframeSpec(.object([:])) == nil)
        #expect(KeyframeSpec(.object(["trigger": .number(1)])) == nil)
        #expect(KeyframeSpec(.object(["spin": .array([.object(["value": .number(1), "duration": .number(10)])])])) == nil)
        #expect(KeyframeSpec(.object(["scale": .array([.object(["value": .number(1)])])])) == nil)
        #expect(
            KeyframeSpec(.object(["scale": .array([.object(["value": .number(1), "duration": .number(10), "curve": .string("wobble")])])]))
                == nil)
        #expect(KeyframeSpec(.object(["scale": .array([])])) == nil)
    }

    @Test func playsEachTrackOnItsOwnTimeline() throws {
        let spec = try #require(
            KeyframeSpec(
                .object([
                    "scale": .array([
                        .object(["value": .number(1.5), "duration": .number(200), "curve": .string("linear")]),
                        .object(["value": .number(1), "duration": .number(200), "curve": .string("linear")]),
                    ]),
                    "y": .array([.object(["value": .number(-20), "duration": .number(100), "curve": .string("linear")])]),
                ])))
        let timeline = KeyframeTimeline(initialValue: EffectValues()) { spec.keyframes(EffectValues()) }
        #expect(abs(timeline.duration - 0.4) < 0.001)
        #expect(abs(timeline.value(time: 0.1).scale - 1.25) < 0.01)
        #expect(abs(timeline.value(time: 0.2).scale - 1.5) < 0.01)
        #expect(abs(timeline.value(time: 0.4).scale - 1) < 0.01)
        #expect(abs(timeline.value(time: 0.05).y + 10) < 0.01)
        #expect(abs(timeline.value(time: 0.3).y + 20) < 0.01)
        #expect(timeline.value(time: 0.3).opacity == 1)
    }
}

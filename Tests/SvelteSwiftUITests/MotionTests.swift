import SwiftUI
import Testing

@testable import SvelteSwiftUI

struct MotionTests {
    @Test func readsTransitionPartsAndArraysOfThem() {
        #expect(MotionTransition(.string("opacity"))?.parts == [.opacity])
        #expect(MotionTransition(.string("move"))?.parts == [.move(.bottom)])
        #expect(MotionTransition(.string("push"))?.parts == [.push(.trailing)])
        #expect(MotionTransition(.object(["move": .string("top")]))?.parts == [.move(.top)])
        #expect(
            MotionTransition(.array([.object(["push": .string("leading")]), .string("slide"), .string("blur")]))?.parts
                == [.push(.leading), .slide, .blur])
        #expect(MotionTransition(.array([.string("wobble"), .string("opacity")]))?.parts == [.opacity])
        #expect(MotionTransition(.array([.object(["move": .string("sideways")]), .string("scale")]))?.parts == [.scale])
        #expect(MotionTransition(.array([.object(["scale": .number(0.95)]), .string("opacity")]))?.parts == [.scaled(0.95), .opacity])
        #expect(MotionTransition(.object(["scale": .number(-1)])) == nil)
        #expect(MotionTransition(.object(["scale": .string("small")])) == nil)
        #expect(MotionTransition(.object(["move": .string("top"), "push": .string("top")])) == nil)
        #expect(MotionTransition(.string("scale opacity")) == nil)
        #expect(MotionTransition(.string("fade")) == nil)
        #expect(MotionTransition(.string("move-top")) == nil)
        #expect(MotionTransition(.array([])) == nil)
        #expect(MotionTransition(nil) == nil)
    }

    @Test func buildsTransitionsOnlyWhenOneIsSet() {
        #expect(MotionTransition.transition(for: [:]) == nil)
        #expect(MotionTransition.transition(for: ["in": .string("scale")]) != nil)
        #expect(MotionTransition.transition(for: ["out": .string("opacity")]) != nil)
        #expect(MotionTransition.transition(for: ["transition": .string("nonsense")]) == nil)
    }

    @Test func readsAnimationNames() {
        #expect(MotionCurve(.string("bouncy"))?.kind == .bouncy)
        #expect(MotionCurve(.bool(true))?.kind == .default)
        #expect(MotionCurve(.string("wobbly")) == nil)
        #expect(MotionCurve(.bool(false)) == nil)
        #expect(MotionCurve(nil) == nil)
        #expect(MotionCurve.from(.bool(false)) == nil)
        #expect(MotionCurve.from(.bool(true)) == MotionCurve())
        #expect(MotionCurve.from(nil) == MotionCurve())
        #expect(MotionCurve.from(.string("")) == MotionCurve())
        #expect(MotionCurve.from(.string("false")) == nil)
    }

    @Test func readsAnimationOptionsInMilliseconds() throws {
        let curve = try #require(
            MotionCurve(
                .object([
                    "type": .string("spring"), "duration": .number(600), "bounce": .number(0.4),
                    "delay": .number(100), "speed": .number(2), "repeat": .number(3), "autoreverses": .bool(false),
                ])))
        #expect(curve.kind == .spring)
        #expect(curve.duration == 0.6)
        #expect(curve.bounce == 0.4)
        #expect(curve.delay == 0.1)
        #expect(curve.speed == 2)
        #expect(curve.repeatCount == 3)
        #expect(curve.autoreverses == false)
        #expect(MotionCurve(.object(["repeat": .bool(true)]))?.repeatCount == -1)
        #expect(MotionCurve(.object(["type": .string("wobbly")])) == nil)
    }

    @Test func clampsOutOfRangeOptions() throws {
        let curve = try #require(
            MotionCurve(
                .object([
                    "duration": .number(-5), "bounce": .number(4), "delay": .number(-1), "speed": .number(0),
                    "repeat": .number(0),
                ])))
        #expect(curve.duration == 0)
        #expect(curve.bounce == 1)
        #expect(curve.delay == 0)
        #expect(curve.speed == 1)
        #expect(curve.repeatCount == nil)
    }

    @Test func buildsASpringFromItsPhysicalParameters() throws {
        let physical = try #require(
            MotionCurve(.object(["stiffness": .number(170), "damping": .number(15), "mass": .number(2)])))
        #expect(physical.kind == .spring)
        #expect(physical.animation == .spring(Spring(mass: 2, stiffness: 170, damping: 15)))
        let bouncy = try #require(MotionCurve(.object(["type": .string("bouncy"), "stiffness": .number(300), "damping": .number(10)])))
        #expect(bouncy.animation == .spring(Spring(mass: 1, stiffness: 300, damping: 10)))
        #expect(MotionCurve(.object(["stiffness": .number(170)]))?.kind == .default)
        #expect(MotionCurve(.object(["stiffness": .number(0), "damping": .number(15)]))?.animation == .default)
        #expect(
            MotionCurve(.object(["type": .string("linear"), "stiffness": .number(170), "damping": .number(15)]))?.animation
                == .linear(duration: 0.35))
    }

    @Test func readsTheInteractiveSpring() throws {
        #expect(MotionCurve(.string("interactiveSpring"))?.animation == .interactiveSpring)
        let quick = try #require(
            MotionCurve(.object(["type": .string("interactiveSpring"), "duration": .number(100), "bounce": .number(0.2)])))
        #expect(quick.animation == .interactiveSpring(duration: 0.1, extraBounce: 0.2))
        let physical = try #require(
            MotionCurve(.object(["type": .string("interactiveSpring"), "stiffness": .number(400), "damping": .number(30)])))
        #expect(physical.animation == .spring(Spring(mass: 1, stiffness: 400, damping: 30), blendDuration: 0.25))
    }

    @Test func readsTimingCurvesFromControlPoints() throws {
        let curve = try #require(
            MotionCurve(
                .object([
                    "type": .string("timingCurve"),
                    "curve": .array([.number(0.4), .number(0), .number(0.2), .number(1)]), "duration": .number(300),
                ])))
        #expect(curve.kind == .timingCurve)
        #expect(curve.bezier == CubicBezier(x1: 0.4, y1: 0, x2: 0.2, y2: 1))
        #expect(curve.animation == Animation.timingCurve(0.4, 0, 0.2, 1, duration: 0.3))
        #expect(MotionCurve(.object(["type": .string("timingCurve")])) == nil)
        #expect(MotionCurve(.object(["type": .string("timingCurve"), "curve": .array([.number(0.4)])])) == nil)
        #expect(MotionCurve(.string("timingCurve")) == nil)
    }

    @Test func disablingAnimationsUsesTheAnimatedGroup() {
        #expect(ModifierSet(attribute: "disablesanimations", value: .bool(true)) == .animated)
    }
}

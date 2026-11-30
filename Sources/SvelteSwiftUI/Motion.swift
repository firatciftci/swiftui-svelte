import SwiftUI

struct MotionCurve: Equatable {
    enum Kind: String {
        case `default`, linear, easeIn, easeOut, easeInOut, spring, bouncy, snappy, interactiveSpring, timingCurve

        var isSpring: Bool { [.spring, .bouncy, .snappy, .interactiveSpring].contains(self) }
    }

    var kind = Kind.default
    var bezier: CubicBezier?
    var duration: Double?
    var bounce: Double?
    var physics: Spring?
    var delay = 0.0
    var speed = 1.0
    var repeatCount: Int?
    var autoreverses = true

    init() {}

    static func from(_ value: JSONValue?) -> Self? {
        guard value?.isTrue != false else { return nil }
        return Self(value) ?? Self()
    }

    init?(_ value: JSONValue?) {
        switch value {
        case let .string(name):
            guard let kind = Kind(rawValue: name), kind != .timingCurve else { return nil }
            self.kind = kind
        case let .object(options):
            if let name = options["type"]?.string {
                guard let kind = Kind(rawValue: name) else { return nil }
                self.kind = kind
            }
            if case let .array(values)? = options["curve"] {
                let points = values.compactMap(\.number)
                guard points.count == 4 else { return nil }
                bezier = CubicBezier(x1: points[0], y1: points[1], x2: points[2], y2: points[3])
            }
            guard kind != .timingCurve || bezier != nil else { return nil }
            duration = options["duration"]?.number.map { max($0, 0) / 1000 }
            bounce = options["bounce"]?.number.map { min(max($0, -1), 1) }
            physics = Self.physics(options)
            if physics != nil, options["type"] == nil { kind = .spring }
            delay = max(options["delay"]?.number ?? 0, 0) / 1000
            speed = options["speed"]?.number.flatMap { $0 > 0 ? $0 : nil } ?? 1
            switch options["repeat"] {
            case .bool(true): repeatCount = -1
            case let .number(count) where count >= 1: repeatCount = options["repeat"]?.integer ?? 1
            default: break
            }
            autoreverses = options["autoreverses"]?.isTrue ?? true
        case .bool(true):
            break
        default:
            return nil
        }
    }

    var animation: Animation {
        var animation = curve
        if delay > 0 { animation = animation.delay(delay) }
        if speed != 1 { animation = animation.speed(speed) }
        switch repeatCount {
        case -1: animation = animation.repeatForever(autoreverses: autoreverses)
        case let .some(count): animation = animation.repeatCount(count, autoreverses: autoreverses)
        case nil: break
        }
        return animation
    }

    private var curve: Animation {
        if kind.isSpring, let physics {
            return kind == .interactiveSpring ? .spring(physics, blendDuration: 0.25) : .spring(physics)
        }
        return switch kind {
        case .default: duration.map { .easeInOut(duration: $0) } ?? .default
        case .linear: .linear(duration: duration ?? 0.35)
        case .easeIn: .easeIn(duration: duration ?? 0.35)
        case .easeOut: .easeOut(duration: duration ?? 0.35)
        case .easeInOut: .easeInOut(duration: duration ?? 0.35)
        case .spring: .spring(duration: duration ?? 0.5, bounce: bounce ?? 0)
        case .bouncy: .spring(duration: duration ?? 0.5, bounce: bounce ?? 0.3)
        case .snappy: .spring(duration: duration ?? 0.5, bounce: bounce ?? 0.15)
        case .interactiveSpring: .interactiveSpring(duration: duration ?? 0.15, extraBounce: bounce ?? 0)
        case .timingCurve:
            bezier.map { Animation.timingCurve($0.x1, $0.y1, $0.x2, $0.y2, duration: duration ?? 0.35) } ?? .default
        }
    }

    private static func physics(_ options: [String: JSONValue]) -> Spring? {
        guard let stiffness = options["stiffness"]?.number, let damping = options["damping"]?.number,
            stiffness > 0, damping >= 0
        else { return nil }
        let mass = options["mass"]?.number.flatMap { $0 > 0 ? $0 : nil } ?? 1
        return Spring(mass: mass, stiffness: stiffness, damping: damping)
    }
}

struct CubicBezier: Equatable {
    let x1: Double
    let y1: Double
    let x2: Double
    let y2: Double
}

struct MotionTransition: Equatable {
    enum Part: Equatable {
        case opacity, scale, slide, blur
        case scaled(Double)
        case move(Edge)
        case push(Edge)
    }

    let parts: Array<Part>

    init?(_ value: JSONValue?) {
        let items: Array<JSONValue> =
            switch value {
            case let .array(items): items
            case let .some(item): [item]
            case nil: []
            }
        let parts = items.compactMap(Self.part)
        guard !parts.isEmpty else { return nil }
        self.parts = parts
    }

    private static func part(_ value: JSONValue) -> Part? {
        switch value {
        case .string("opacity"): .opacity
        case .string("scale"): .scale
        case .string("slide"): .slide
        case .string("blur"): .blur
        case .string("move"): .move(.bottom)
        case .string("push"): .push(.trailing)
        case let .object(options) where options.count == 1:
            if let size = options["scale"]?.number, size >= 0 {
                .scaled(size)
            } else if let edge = edge(options["move"]?.string) {
                .move(edge)
            } else if let edge = edge(options["push"]?.string) {
                .push(edge)
            } else {
                nil
            }
        default: nil
        }
    }

    private static func edge(_ name: String?) -> Edge? {
        switch name {
        case "top": .top
        case "bottom": .bottom
        case "leading": .leading
        case "trailing": .trailing
        default: nil
        }
    }

    var transition: AnyTransition {
        var result: AnyTransition?
        for part in parts {
            let next: AnyTransition =
                switch part {
                case .opacity: .opacity
                case .scale: .scale
                case let .scaled(size): .scale(scale: size)
                case .slide: .slide
                case .blur: AnyTransition(.blurReplace)
                case let .move(edge): .move(edge: edge)
                case let .push(edge): .push(from: edge)
                }
            result = result.map { $0.combined(with: next) } ?? next
        }
        return result ?? .identity
    }

    static func curve(for attributes: [String: JSONValue]) -> MotionCurve? {
        guard Self(attributes["transition"]) != nil || Self(attributes["in"]) != nil || Self(attributes["out"]) != nil
        else { return nil }
        return MotionCurve.from(attributes["animation"])
    }

    static func transition(for attributes: [String: JSONValue]) -> AnyTransition? {
        let both = Self(attributes["transition"])
        let insertion = Self(attributes["in"]) ?? both
        let removal = Self(attributes["out"]) ?? both
        guard insertion != nil || removal != nil else { return nil }
        return AnyTransition.asymmetric(
            insertion: insertion?.transition ?? .identity,
            removal: removal?.transition ?? .identity
        )
        .animation(MotionCurve.from(attributes["animation"])?.animation)
    }
}

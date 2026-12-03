import SwiftUI

nonisolated struct EffectValues: Equatable, Sendable {
    static let names: Set<String> = ["opacity", "scale", "blur", "rotation", "x", "y", "brightness"]

    var opacity = 1.0
    var scale = 1.0
    var blur = 0.0
    var rotation = 0.0
    var x = 0.0
    var y = 0.0
    var brightness = 0.0

    init() {}

    init?(_ fields: [String: JSONValue]) {
        for (name, value) in fields {
            guard let number = value.number else { return nil }
            switch name {
            case "opacity": opacity = number
            case "scale": scale = number
            case "blur": blur = number
            case "rotation": rotation = number
            case "x": x = number
            case "y": y = number
            case "brightness": brightness = number
            default: return nil
            }
        }
    }
}

nonisolated private struct EffectModifier: ViewModifier {
    let values: EffectValues
    let names: Set<String>

    func body(content: Content) -> some View {
        content
            .gated(names.contains("opacity")) { $0.opacity(values.opacity) }
            .gated(names.contains("scale")) { $0.scaleEffect(values.scale) }
            .gated(names.contains("blur")) { $0.blur(radius: values.blur) }
            .gated(names.contains("rotation")) { $0.rotationEffect(.degrees(values.rotation)) }
            .gated(names.contains("x") || names.contains("y")) { $0.offset(x: values.x, y: values.y) }
            .gated(names.contains("brightness")) { $0.brightness(values.brightness) }
    }
}

struct PhaseSpec: Equatable {
    struct Step: Equatable {
        let values: EffectValues
        let curve: MotionCurve?
    }

    let steps: Array<Step>
    let names: Set<String>
    let trigger: JSONValue?

    init?(_ value: JSONValue?) {
        let list: JSONValue?
        switch value {
        case .array: (list, trigger) = (value, nil)
        case let .object(fields): (list, trigger) = (fields["steps"], fields["trigger"])
        default: return nil
        }
        guard case let .array(items) = list, items.count >= 2 else { return nil }
        var steps: Array<Step> = []
        var names: Set<String> = []
        for item in items {
            guard case var .object(fields) = item else { return nil }
            let animation = fields.removeValue(forKey: "animation")
            let curve = animation.flatMap(MotionCurve.init)
            guard animation == nil || curve != nil, let values = EffectValues(fields) else { return nil }
            steps.append(Step(values: values, curve: curve))
            names.formUnion(fields.keys)
        }
        self.steps = steps
        self.names = names
    }
}

struct KeyframeSpec: Equatable {
    struct Frame: Equatable {
        enum Curve: String {
            case linear, cubic, spring, move
        }

        let value: Double
        let duration: Double
        let curve: Curve
    }

    let tracks: [String: Array<Frame>]
    let trigger: JSONValue?

    init?(_ value: JSONValue?) {
        guard case var .object(fields) = value else { return nil }
        trigger = fields.removeValue(forKey: "trigger")
        var tracks: [String: Array<Frame>] = [:]
        for (name, list) in fields {
            guard EffectValues.names.contains(name), case let .array(items) = list, !items.isEmpty else { return nil }
            var frames: Array<Frame> = []
            for item in items {
                guard let frame = Self.frame(item) else { return nil }
                frames.append(frame)
            }
            tracks[name] = frames
        }
        guard !tracks.isEmpty else { return nil }
        self.tracks = tracks
    }

    private static func frame(_ value: JSONValue) -> Frame? {
        guard case let .object(fields) = value, let target = fields["value"]?.number, let duration = fields["duration"]?.number else {
            return nil
        }
        var curve = Frame.Curve.cubic
        if let name = fields["curve"] {
            guard let named = name.string.flatMap(Frame.Curve.init(rawValue:)) else { return nil }
            curve = named
        }
        return Frame(value: target, duration: max(duration, 0) / 1000, curve: curve)
    }

    @KeyframesBuilder<EffectValues> func keyframes(_: EffectValues) -> some Keyframes<EffectValues> {
        KeyframeTrack(\.opacity) { Self.frames(tracks["opacity"]) }
        KeyframeTrack(\.scale) { Self.frames(tracks["scale"]) }
        KeyframeTrack(\.blur) { Self.frames(tracks["blur"]) }
        KeyframeTrack(\.rotation) { Self.frames(tracks["rotation"]) }
        KeyframeTrack(\.x) { Self.frames(tracks["x"]) }
        KeyframeTrack(\.y) { Self.frames(tracks["y"]) }
        KeyframeTrack(\.brightness) { Self.frames(tracks["brightness"]) }
    }

    @KeyframeTrackContentBuilder<Double> private static func frames(_ frames: Array<Frame>?) -> some KeyframeTrackContent<Double> {
        for frame in frames ?? [] {
            switch frame.curve {
            case .linear: LinearKeyframe(frame.value, duration: frame.duration)
            case .cubic: CubicKeyframe(frame.value, duration: frame.duration)
            case .spring: SpringKeyframe(frame.value, duration: frame.duration)
            case .move: MoveKeyframe(frame.value)
            }
        }
    }
}

struct Sequences: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        content
            .ifLet(PhaseSpec(attributes["phases"])) { view, spec in view.modifier(Phases(spec: spec)) }
            .ifLet(KeyframeSpec(attributes["keyframes"])) { view, spec in view.modifier(Keyframed(spec: spec)) }
    }
}

private struct Phases: ViewModifier {
    let spec: PhaseSpec

    func body(content: Content) -> some View {
        let indices = Array(spec.steps.indices)
        if let trigger = spec.trigger {
            content.phaseAnimator(indices, trigger: trigger) { view, index in
                view.modifier(EffectModifier(values: spec.steps[index].values, names: spec.names))
            } animation: {
                spec.steps[$0].curve?.animation ?? .default
            }
        } else {
            content.phaseAnimator(indices) { view, index in
                view.modifier(EffectModifier(values: spec.steps[index].values, names: spec.names))
            } animation: {
                spec.steps[$0].curve?.animation ?? .default
            }
        }
    }
}

private struct Keyframed: ViewModifier {
    let spec: KeyframeSpec

    func body(content: Content) -> some View {
        if let trigger = spec.trigger {
            content.keyframeAnimator(
                initialValue: EffectValues(), trigger: trigger,
                content: { view, values in view.modifier(EffectModifier(values: values, names: Set(spec.tracks.keys))) },
                keyframes: spec.keyframes)
        } else {
            content.keyframeAnimator(
                initialValue: EffectValues(), repeating: true,
                content: { view, values in view.modifier(EffectModifier(values: values, names: Set(spec.tracks.keys))) },
                keyframes: spec.keyframes)
        }
    }
}

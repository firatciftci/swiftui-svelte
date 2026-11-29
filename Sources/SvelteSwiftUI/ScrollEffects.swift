import SwiftUI

struct ScrollEffects: ViewModifier {
    let attributes: [String: JSONValue]

    func body(content: Content) -> some View {
        let transition = Transition(attributes["scrolltransition"])
        let parallax = Parallax(attributes["parallax"])
        content
            .scrollTransition(transition?.configuration ?? .identity, axis: transition?.axis) { effect, phase in
                Transition.apply(transition, to: effect, at: phase.value)
            }
            .visualEffect { effect, proxy in effect.offset(parallax.offset(in: proxy.frame(in: .scrollView))) }
    }

    nonisolated struct Range: Equatable, Sendable {
        let leading: Double
        let identity: Double
        let trailing: Double

        init(leading: Double, identity: Double, trailing: Double) {
            (self.leading, self.identity, self.trailing) = (leading, identity, trailing)
        }

        init?(_ value: JSONValue?) {
            guard case let .array(values) = value else { return nil }
            let numbers = values.compactMap(\.number)
            guard numbers.count == values.count else { return nil }
            switch numbers.count {
            case 2: self.init(leading: numbers[0], identity: numbers[1], trailing: numbers[0])
            case 3: self.init(leading: numbers[0], identity: numbers[1], trailing: numbers[2])
            default: return nil
            }
        }

        func value(at phase: Double) -> Double {
            identity + ((phase < 0 ? leading : trailing) - identity) * abs(phase)
        }
    }

    nonisolated struct Transition: Equatable, Sendable {
        let opacity: Range?
        let scale: Range?
        let blur: Range?
        let rotation: Range?
        let x: Range?
        let y: Range?
        let brightness: Range?
        let axis: Axis?
        let isAnimated: Bool
        let threshold: Double?

        init?(_ value: JSONValue?) {
            guard case let .object(options) = value else { return nil }
            opacity = Range(options["opacity"])
            scale = Range(options["scale"])
            blur = Range(options["blur"])
            rotation = Range(options["rotation"])
            x = Range(options["x"])
            y = Range(options["y"])
            brightness = Range(options["brightness"])
            guard [opacity, scale, blur, rotation, x, y, brightness].contains(where: { $0 != nil }) else { return nil }
            axis =
                switch options["axis"]?.string {
                case "horizontal": .horizontal
                case "vertical": .vertical
                default: nil
                }
            isAnimated = options["animated"]?.isTrue == true
            threshold = options["threshold"]?.number.map { min(max($0, 0), 1) }
        }

        var configuration: ScrollTransitionConfiguration {
            let configuration: ScrollTransitionConfiguration = isAnimated ? .animated : .interactive
            return threshold.map { configuration.threshold(.visible($0)) } ?? configuration
        }

        static func apply(_ transition: Self?, to effect: EmptyVisualEffect, at phase: Double) -> some VisualEffect {
            func value(_ range: Range?, _ fallback: Double) -> Double { range?.value(at: phase) ?? fallback }
            return
                effect
                .opacity(value(transition?.opacity, 1))
                .scaleEffect(value(transition?.scale, 1))
                .blur(radius: value(transition?.blur, 0))
                .rotationEffect(.degrees(value(transition?.rotation, 0)))
                .offset(x: value(transition?.x, 0), y: value(transition?.y, 0))
                .brightness(value(transition?.brightness, 0))
        }
    }

    nonisolated struct Parallax: Equatable, Sendable {
        let axis: Axis
        let factor: CGFloat

        init(_ value: JSONValue?) {
            guard case let .object(options) = value else {
                (axis, factor) = (.vertical, 0)
                return
            }
            axis = options["axis"]?.string == "horizontal" ? .horizontal : .vertical
            factor = options["factor"]?.number ?? 0
        }

        func offset(in frame: CGRect) -> CGSize {
            axis == .vertical ? CGSize(width: 0, height: -frame.minY * factor) : CGSize(width: -frame.minX * factor, height: 0)
        }
    }
}

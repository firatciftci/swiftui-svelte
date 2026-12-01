import SwiftUI

nonisolated struct Hinge: Equatable, Sendable {
    private static let statuses = ["unknown", "closed", "partiallyOpen", "fullyOpen"]

    let status: String
    let degrees: Double

    init(status: Int, radians: CGFloat) {
        self.status = Self.statuses.indices.contains(status) ? Self.statuses[status] : "unknown"
        degrees = (Double(radians) * 180 / .pi * 100).rounded() / 100
    }

    var json: JSONValue {
        ["status": .string(status), "angle": .number(degrees)]
    }
}

#if os(iOS)
    struct HingeObserver: UIViewRepresentable {
        let onChange: (Hinge?) -> Void

        func makeUIView(context _: Context) -> HingeView {
            HingeView(onChange: onChange)
        }

        func updateUIView(_ view: HingeView, context _: Context) {
            view.onChange = onChange
        }
    }

    final class HingeView: UIView {
        var onChange: (Hinge?) -> Void

        init(onChange: @escaping (Hinge?) -> Void) {
            self.onChange = onChange
            super.init(frame: .zero)
            isUserInteractionEnabled = false
            #if !targetEnvironment(macCatalyst)
                if #available(iOS 27.1, *) {
                    addInteraction(
                        UIHingeInteraction { [weak self] _, update in
                            self?.onChange(update.hinge.map { Hinge(status: $0.status.rawValue, radians: $0.angle) })
                        })
                }
            #endif
        }

        @available(*, unavailable)
        required init?(coder _: NSCoder) {
            fatalError("HingeView is created in code")
        }
    }
#endif

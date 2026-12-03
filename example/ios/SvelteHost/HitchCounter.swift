import QuartzCore
import SwiftUI
import UIKit

@MainActor
@Observable
final class HitchCounter: NSObject {
    static let isEnabled = ProcessInfo.processInfo.arguments.contains("-countHitches")

    private(set) var report = "frames=0 hitches=0 hitchms=0"
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var last: CFTimeInterval = 0
    @ObservationIgnored private var published: CFTimeInterval = 0
    @ObservationIgnored private var released: CFTimeInterval = 0
    @ObservationIgnored private var touches = 0
    @ObservationIgnored private var frames = 0
    @ObservationIgnored private var hitches = 0
    @ObservationIgnored private var hitchTime: CFTimeInterval = 0

    func start() {
        guard link == nil else { return }
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        self.link = link
        for window in UIApplication.shared.connectedScenes.flatMap({ ($0 as? UIWindowScene)?.windows ?? [] }) {
            window.addGestureRecognizer(TouchWatcher(counter: self))
        }
    }

    func touched(_ change: Int) {
        touches = max(touches + change, 0)
        if touches == 0 { released = CACurrentMediaTime() }
    }

    @objc private func tick(_ link: CADisplayLink) {
        defer { last = link.timestamp }
        guard last > 0, touches > 0 || link.timestamp - released < 0.4 else { return }
        let interval = link.targetTimestamp - link.timestamp
        let gap = link.timestamp - last
        frames += 1
        if gap > interval * 1.5 {
            hitches += 1
            hitchTime += gap - interval
        }
        guard link.timestamp - published > 0.25 else { return }
        published = link.timestamp
        report = "frames=\(frames) hitches=\(hitches) hitchms=\(Int((hitchTime * 1000).rounded()))"
    }
}

private final class TouchWatcher: UIGestureRecognizer, UIGestureRecognizerDelegate {
    private weak var counter: HitchCounter?

    init(counter: HitchCounter) {
        self.counter = counter
        super.init(target: nil, action: nil)
        cancelsTouchesInView = false
        delaysTouchesBegan = false
        delaysTouchesEnded = false
        delegate = self
    }

    override func touchesBegan(_ touches: Set<UITouch>, with _: UIEvent) {
        counter?.touched(touches.count)
    }

    override func touchesEnded(_ touches: Set<UITouch>, with _: UIEvent) {
        counter?.touched(-touches.count)
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with _: UIEvent) {
        counter?.touched(-touches.count)
    }

    func gestureRecognizer(_: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith _: UIGestureRecognizer) -> Bool {
        true
    }
}

struct HitchReport: ViewModifier {
    @State private var counter = HitchCounter()

    func body(content: Content) -> some View {
        content
            .overlay(alignment: .bottomTrailing) {
                Text(verbatim: counter.report)
                    .font(.caption2)
                    .opacity(0.01)
                    .accessibilityIdentifier("hitches")
                    .allowsHitTesting(false)
            }
            .onAppear { counter.start() }
    }
}

extension View {
    @ViewBuilder func hitchReport(_ isEnabled: Bool) -> some View {
        if isEnabled { modifier(HitchReport()) } else { self }
    }
}

import SwiftUI

struct PointerTracking: ViewModifier {
    let node: Node
    let origin: CGPoint
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        let id = node.id
        let runtime = runtime
        let action = node.attributes["touchaction"]?.string
        let isOn = node.listens(to: "pointer")
        let report = { (phase: String, location: CGPoint) in
            let local = CGPoint(x: location.x - origin.x, y: location.y - origin.y)
            runtime.dispatch(
                id, "pointer", ["phase": .string(phase), "location": Gestures.point(local), "client": Gestures.point(location)])
        }
        content
            #if canImport(UIKit)
                .background(TouchTracker(node: node, action: action, isOn: isOn, report: report))
                    #if os(iOS)
                        .gesture(TouchProbe(owner: ObjectIdentifier(node), isOn: isOn))
                    #endif
            #else
                .simultaneousGesture(Self.tracker(isOn, report))
            #endif
    }

    #if !canImport(UIKit)
        private static func tracker(_ isOn: Bool, _ report: @escaping (String, CGPoint) -> Void) -> some Gesture {
            DragGesture(minimumDistance: 0, coordinateSpace: .global)
                .onChanged { value in
                    if isOn { report(value.translation == .zero ? "down" : "move", value.location) }
                }
                .onEnded { if isOn { report("up", $0.location) } }
        }
    #endif
}

#if canImport(UIKit)
    struct TouchTracker: UIViewRepresentable {
        let node: Node
        let action: String?
        let isOn: Bool
        let report: (String, CGPoint) -> Void

        func makeUIView(context _: Context) -> TouchAnchor {
            let anchor = TouchAnchor()
            anchor.isUserInteractionEnabled = false
            configure(anchor)
            return anchor
        }

        func updateUIView(_ anchor: TouchAnchor, context _: Context) {
            configure(anchor)
        }

        private func configure(_ anchor: TouchAnchor) {
            anchor.recognizer.owner = ObjectIdentifier(node)
            anchor.recognizer.report = report
            anchor.recognizer.touchAction = action
            anchor.recognizer.isEnabled = isOn
            node.capturePointer = { [weak recognizer = anchor.recognizer] in recognizer?.capture() }
        }
    }

    #if os(iOS)
        struct TouchProbe: UIGestureRecognizerRepresentable {
            let owner: ObjectIdentifier
            let isOn: Bool

            func makeUIGestureRecognizer(context _: Context) -> ProbeRecognizer {
                ProbeRecognizer()
            }

            func updateUIGestureRecognizer(_ probe: ProbeRecognizer, context _: Context) {
                probe.owner = owner
                probe.isEnabled = isOn
            }
        }

        final class ProbeRecognizer: UIGestureRecognizer {
            var owner: ObjectIdentifier?

            override func touchesBegan(_ touches: Set<UITouch>, with _: UIEvent) {
                for touch in touches {
                    for case let tracker as TouchRecognizer in touch.gestureRecognizers ?? [] where tracker.owner == owner {
                        tracker.confirm(touch)
                    }
                }
                state = .failed
            }
        }
    #endif

    final class TouchAnchor: UIView {
        let recognizer = TouchRecognizer()

        override func didMoveToWindow() {
            super.didMoveToWindow()
            recognizer.view?.removeGestureRecognizer(recognizer)
            recognizer.anchor = self
            window?.addGestureRecognizer(recognizer)
        }
    }

    final class TouchRecognizer: UIGestureRecognizer, UIGestureRecognizerDelegate {
        var report: ((String, CGPoint) -> Void)?
        var touchAction: String?
        var owner: ObjectIdentifier?
        weak var anchor: UIView?
        private var touch: UITouch?
        private weak var confirmed: UITouch?
        private var isTracking = false
        private var isCaptured = false
        private var pans: Array<UIPanGestureRecognizer> = []
        private var held: Array<UIGestureRecognizer> = []

        override init(target: Any?, action: Selector?) {
            super.init(target: target, action: action)
            delegate = self
            cancelsTouchesInView = false
            delaysTouchesBegan = false
            delaysTouchesEnded = false
        }

        override func touchesBegan(_ touches: Set<UITouch>, with _: UIEvent) {
            guard touch == nil, let first = touches.first else { return }
            touch = first
            #if os(iOS)
                if confirmed === first { begin(first) }
            #else
                begin(first)
            #endif
        }

        func confirm(_ touch: UITouch) {
            confirmed = touch
            if self.touch === touch, !isTracking { begin(touch) }
        }

        private func begin(_ touch: UITouch) {
            isTracking = true
            watchScrolling(from: touch.view)
            report?("down", touch.location(in: nil))
        }

        override func touchesMoved(_ touches: Set<UITouch>, with _: UIEvent) {
            guard isTracking, let touch, touches.contains(touch) else { return }
            if isCaptured { state = .changed }
            report?("move", touch.location(in: nil))
        }

        override func touchesEnded(_ touches: Set<UITouch>, with _: UIEvent) {
            guard let touch, touches.contains(touch) else { return }
            finish("up", at: touch.location(in: nil))
        }

        override func touchesCancelled(_ touches: Set<UITouch>, with _: UIEvent) {
            guard let touch, touches.contains(touch) else { return }
            finish("cancel", at: touch.location(in: nil))
        }

        override func reset() {
            isCaptured = false
            if let touch { finish("cancel", at: touch.location(in: nil)) }
            super.reset()
        }

        func gestureRecognizer(_: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
            !isCaptured || other is TouchRecognizer
        }

        func capture() {
            guard isTracking, !isCaptured else { return }
            for pan in pans {
                pan.removeTarget(self, action: #selector(panChanged))
                pan.isEnabled = false
                held.append(pan)
            }
            pans = []
            isCaptured = true
            state = .began
        }

        func gestureRecognizer(_: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            guard self.touch == nil, let anchor, anchor.window === touch.window, let hit = touch.view else { return self.touch === touch }
            let isOwnHierarchy = anchor.isDescendant(of: hit) || hit.isDescendant(of: anchor.superview ?? anchor)
            return isOwnHierarchy && anchor.bounds.contains(touch.location(in: anchor))
        }

        @objc private func panChanged(_ pan: UIPanGestureRecognizer) {
            guard pan.state == .began, let touch else { return }
            finish("cancel", at: touch.location(in: nil))
        }

        private func watchScrolling(from start: UIView?) {
            var ancestor = start ?? view
            while let current = ancestor {
                if let scrollView = current as? UIScrollView, scrollView.isScrollEnabled {
                    let pan = scrollView.panGestureRecognizer
                    if Self.allows(touchAction, scrollView) {
                        pan.addTarget(self, action: #selector(panChanged))
                        pans.append(pan)
                    } else if pan.isEnabled {
                        pan.isEnabled = false
                        held.append(pan)
                    }
                }
                ancestor = current.superview
            }
            if touchAction == "none" || touchAction == "pan-y" { holdBackSwipe(from: start ?? view) }
        }

        private func holdBackSwipe(from start: UIView?) {
            guard let start, let root = start.window?.rootViewController else { return }
            var controllers = [root]
            while let controller = controllers.popLast() {
                controllers.append(contentsOf: controller.children)
                if let presented = controller.presentedViewController { controllers.append(presented) }
                guard let navigation = controller as? UINavigationController, controller.isViewLoaded,
                    start.isDescendant(of: controller.view)
                else { continue }
                var swipes = [navigation.interactivePopGestureRecognizer]
                if #available(iOS 26, visionOS 26, *) { swipes.append(navigation.interactiveContentPopGestureRecognizer) }
                for case let swipe? in swipes where swipe.isEnabled {
                    swipe.isEnabled = false
                    held.append(swipe)
                }
            }
        }

        static func allows(_ action: String?, _ scrollView: UIScrollView) -> Bool {
            let size = scrollView.contentSize
            let bounds = scrollView.bounds.size
            let isHorizontal = size.width > bounds.width + 0.5
            let isVertical = size.height > bounds.height + 0.5
            switch action {
            case "none": return false
            case "pan-x": return !isVertical
            case "pan-y": return !isHorizontal
            default: return true
            }
        }

        private func finish(_ phase: String, at location: CGPoint) {
            touch = nil
            for pan in pans { pan.removeTarget(self, action: #selector(panChanged)) }
            for pan in held { pan.isEnabled = true }
            pans = []
            held = []
            if isTracking { report?(phase, location) }
            isTracking = false
            if isCaptured {
                isCaptured = false
                state = phase == "up" ? .ended : .cancelled
            } else if state == .possible {
                state = .failed
            }
        }
    }
#endif

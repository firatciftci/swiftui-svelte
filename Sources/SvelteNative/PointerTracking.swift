import SwiftUI

struct PointerTracking: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @State private var origin = CGPoint.zero

    func body(content: Content) -> some View {
        let id = node.id
        let runtime = runtime
        let origin = origin
        let action = node.attributes["touchaction"]?.string
        let isOn = node.listens(to: "pointer")
        let report = { (phase: String, location: CGPoint) in
            let local = CGPoint(x: location.x - origin.x, y: location.y - origin.y)
            runtime.dispatch(id, "pointer", ["phase": .string(phase), "location": Gestures.point(local)])
        }
        content
            .onGeometryChange(for: CGPoint.self, of: { $0.frame(in: .global).origin }, action: { self.origin = $0 })
            #if canImport(UIKit)
                .background(TouchTracker(node: node, action: action, isOn: isOn, report: report))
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
            anchor.recognizer.report = report
            anchor.recognizer.touchAction = action
            anchor.recognizer.isEnabled = isOn
            node.capturePointer = { [weak recognizer = anchor.recognizer] in recognizer?.capture() }
        }
    }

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
        weak var anchor: UIView?
        private var touch: UITouch?
        private var isCaptured = false
        private var pans: Array<UIPanGestureRecognizer> = []
        private var held: Array<UIPanGestureRecognizer> = []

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
            watchScrolling(from: first.view)
            report?("down", first.location(in: nil))
        }

        override func touchesMoved(_ touches: Set<UITouch>, with _: UIEvent) {
            guard let touch, touches.contains(touch) else { return }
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
            guard touch != nil, !isCaptured else { return }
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
            report?(phase, location)
            if isCaptured {
                isCaptured = false
                state = phase == "up" ? .ended : .cancelled
            } else if state == .possible {
                state = .failed
            }
        }
    }
#endif

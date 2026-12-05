#if DEBUG && canImport(UIKit)
    import Darwin
    import UIKit

    struct WindowSurface: InputSurface {
        let window: UIWindow

        private static var isAccessible = false
        private static let container = NSSelectorFromString("accessibilityContainer")

        static var keyWindow: UIWindow? {
            let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows)
            return windows.first(where: \.isKeyWindow) ?? windows.first
        }

        var bounds: CGRect { window.bounds }

        private var screenSpace: any UICoordinateSpace {
            #if os(visionOS)
                window
            #else
                window.windowScene?.screen.coordinateSpace ?? window
            #endif
        }

        func settle() async {
            guard Self.enableAccessibility() else { return }
            var last: Array<String> = []
            var stable = 0
            for frame in 0..<60 {
                try? await Task.sleep(for: .milliseconds(16))
                let current = elements(probing: nil).map { "\($0.label) \($0.frame) \($0.isReachable) \($0.isEnabled)" }
                stable = !isTransitioning && !current.isEmpty && current == last ? stable + 1 : 0
                last = current
                if frame >= 5, stable >= 3 { return }
            }
        }

        private var isTransitioning: Bool {
            var controller = window.rootViewController
            while let current = controller {
                if current.transitionCoordinator != nil || current.isBeingPresented || current.isBeingDismissed { return true }
                controller = current.presentedViewController
            }
            return false
        }

        func elements(probing point: CGPoint?) -> Array<InspectableElement> {
            var found: Array<(object: NSObject, isBlocked: Bool)> = []
            collect(window, isBlocked: false, into: &found)
            let hit = point.flatMap { window.hitTest($0, with: nil) }
            return found.map { object, isBlocked in
                let frame = window.convert(object.accessibilityFrame, from: screenSpace)
                let target = point.map { _ in hit } ?? window.hitTest(CGPoint(x: frame.midX, y: frame.midY), with: nil)
                return InspectableElement(
                    frame: frame,
                    label: object.accessibilityLabel ?? "",
                    identifier: (object as? UIAccessibilityIdentification)?.accessibilityIdentifier,
                    isEnabled: !object.accessibilityTraits.contains(.notEnabled),
                    isReachable: !isBlocked && Self.isReachable(object, from: target),
                    activate: { [weak object] in object.map(Self.activate) ?? false }
                )
            }
        }

        func textInput(covering frame: CGRect?, placeholder: String?) -> TextInput? {
            var fields: Array<UIView & UIKeyInput> = []
            collectFields(window, into: &fields)
            let point = frame.map { CGPoint(x: $0.midX, y: $0.midY) }
            let field = fields.first { field in
                guard let point else { return placeholder != nil && (field as? UITextField)?.placeholder == placeholder }
                return field.convert(field.bounds, to: window).insetBy(dx: -1, dy: -1).contains(point)
            }
            guard let field else { return nil }
            let center = point ?? field.convert(CGPoint(x: field.bounds.midX, y: field.bounds.midY), to: window)
            return Self.input(field, isReachable: window.hitTest(center, with: nil)?.isDescendant(of: field) == true)
        }

        func focusedInput() -> TextInput? {
            var fields: Array<UIView & UIKeyInput> = []
            collectFields(window, into: &fields)
            return fields.first(where: \.isFirstResponder).map { Self.input($0, isReachable: true) }
        }

        private static func input(_ field: UIView & UIKeyInput, isReachable: Bool) -> TextInput {
            TextInput(
                isEnabled: (field as? UITextField)?.isEnabled ?? (field as? UITextView)?.isEditable ?? true,
                isReachable: isReachable,
                focus: { [weak field] in field?.becomeFirstResponder() ?? false },
                insert: { [weak field] in field?.insertText($0) },
                deleteBackward: { [weak field] in field?.deleteBackward() }
            )
        }

        private func collect(_ object: NSObject, isBlocked: Bool, into found: inout Array<(object: NSObject, isBlocked: Bool)>) {
            if let view = object as? UIView, view.isHidden || view.alpha < 0.01 { return }
            guard !object.accessibilityElementsHidden else { return }
            if object.isAccessibilityElement {
                found.append((object, isBlocked))
                return
            }
            let children = Self.children(of: object)
            let modal = children.last { ($0 as? UIView).map { !$0.isHidden && $0.accessibilityViewIsModal } == true }
            for child in children { collect(child, isBlocked: isBlocked || (modal != nil && child !== modal), into: &found) }
        }

        private func collectFields(_ view: UIView, into fields: inout Array<UIView & UIKeyInput>) {
            guard !view.isHidden, view.alpha >= 0.01 else { return }
            if let field = view as? UIView & UIKeyInput, field is UITextField || field is UITextView {
                fields.append(field)
                return
            }
            for subview in view.subviews { collectFields(subview, into: &fields) }
        }

        private static func children(of object: NSObject) -> Array<NSObject> {
            if let elements = object.accessibilityElements { return elements.compactMap { $0 as? NSObject } }
            let count = object.accessibilityElementCount()
            if count != NSNotFound, count > 0 {
                return (0..<count).compactMap { object.accessibilityElement(at: $0) as? NSObject }
            }
            return (object as? UIView)?.subviews ?? []
        }

        private static func isReachable(_ object: NSObject, from hit: UIView?) -> Bool {
            guard let hit else { return false }
            var current: Any? = object
            while let candidate = current as? NSObject {
                if let view = candidate as? UIView { return hit.isDescendant(of: view) }
                current = candidate.responds(to: Self.container) ? candidate.value(forKey: "accessibilityContainer") : nil
            }
            return false
        }

        private static func activate(_ object: NSObject) -> Bool {
            if object.accessibilityActivate() { return true }
            guard let control = object as? UIControl, control.isEnabled else { return false }
            control.sendActions(for: .touchUpInside)
            return true
        }

        private static func enableAccessibility() -> Bool {
            if isAccessible { return true }
            guard let library = dlopen("/usr/lib/libAccessibility.dylib", RTLD_NOW),
                let symbol = dlsym(library, "_AXSApplicationAccessibilitySetEnabled")
            else { return false }
            typealias SetEnabled = @convention(c) (UInt8) -> Void
            unsafeBitCast(symbol, to: SetEnabled.self)(1)
            isAccessible = true
            return true
        }
    }
#endif

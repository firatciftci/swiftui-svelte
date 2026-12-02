import SwiftUI

#if canImport(UIKit)
    import Combine
    import UIKit

    struct HostObserver: UIViewRepresentable {
        let windows: HostWindows
        let appearance: ColorScheme?
        let onScheme: (ColorScheme) -> Void
        let onHinge: (Hinge?) -> Void
        let onKeyboard: (Double) -> Void

        func makeUIView(context _: Context) -> HostObserverView {
            HostObserverView(windows: windows, onScheme: onScheme, onHinge: onHinge, onKeyboard: onKeyboard)
        }

        func updateUIView(_ view: HostObserverView, context _: Context) {
            view.onScheme = onScheme
            view.onHinge = onHinge
            view.onKeyboard = onKeyboard
            view.appearance = appearance
        }

        static func dismantleUIView(_ view: HostObserverView, coordinator _: ()) {
            view.windows.move(from: view.reported, to: nil)
        }
    }

    final class HostObserverView: UIView {
        let windows: HostWindows
        weak var reported: UIWindow?
        var onScheme: (ColorScheme) -> Void
        var onHinge: (Hinge?) -> Void
        var onKeyboard: (Double) -> Void
        var appearance: ColorScheme? {
            didSet { if appearance != oldValue { applyAppearance() } }
        }
        private weak var styledWindow: UIWindow?
        private var activation: AnyCancellable?
        private var keyboard: AnyCancellable?
        private var registration: (any UITraitChangeRegistration)?

        init(
            windows: HostWindows, onScheme: @escaping (ColorScheme) -> Void, onHinge: @escaping (Hinge?) -> Void,
            onKeyboard: @escaping (Double) -> Void
        ) {
            self.windows = windows
            self.onScheme = onScheme
            self.onHinge = onHinge
            self.onKeyboard = onKeyboard
            super.init(frame: .zero)
            isUserInteractionEnabled = false
            #if os(iOS)
                keyboard = NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)
                    .map(Self.keyboardHeight)
                    .merge(with: NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification).map { _ in 0 })
                    .sink { [weak self] in self?.onKeyboard($0) }
            #endif
            #if os(iOS) && !targetEnvironment(macCatalyst)
                if #available(iOS 27.1, *) {
                    addInteraction(
                        UIHingeInteraction { [weak self] _, update in
                            self?.onHinge(update.hinge.map { Hinge(status: $0.status.rawValue, radians: $0.angle) })
                        })
                }
            #endif
        }

        @available(*, unavailable)
        required init?(coder _: NSCoder) {
            fatalError("HostObserverView is created in code")
        }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            windows.move(from: reported, to: window)
            reported = window
            if window !== styledWindow { release() }
            applyAppearance()
            guard registration == nil, let scene = window?.windowScene else { return }
            report()
            registration = scene.registerForTraitChanges([UITraitUserInterfaceStyle.self]) { [weak self] (_: UIWindowScene, _) in
                self?.report()
            }
            activation = NotificationCenter.default
                .publisher(for: UIApplication.didBecomeActiveNotification)
                .sink { [weak self] _ in self?.report() }
        }

        private func applyAppearance() {
            guard let window else { return }
            guard let appearance else {
                release()
                return
            }
            styledWindow = window
            window.overrideUserInterfaceStyle = appearance == .dark ? .dark : .light
        }

        private func release() {
            styledWindow?.overrideUserInterfaceStyle = .unspecified
            styledWindow = nil
        }

        #if os(iOS)
            private static func keyboardHeight(_ notification: Notification) -> Double {
                guard let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return 0 }
                let screenHeight = (notification.object as? UIScreen)?.bounds.height ?? frame.maxY
                return max(0, screenHeight - frame.minY)
            }
        #endif

        private func report() {
            guard let scene = window?.windowScene, scene.activationState == .foregroundActive else { return }
            onScheme(scene.traitCollection.userInterfaceStyle == .dark ? .dark : .light)
        }
    }
#elseif canImport(AppKit)
    import AppKit

    struct HostObserver: NSViewRepresentable {
        let windows: HostWindows
        let appearance: ColorScheme?
        let onScheme: (ColorScheme) -> Void
        let onHinge: (Hinge?) -> Void
        let onKeyboard: (Double) -> Void

        func makeNSView(context _: Context) -> HostObserverView {
            HostObserverView(windows: windows, onScheme: onScheme)
        }

        func updateNSView(_ view: HostObserverView, context _: Context) {
            view.onScheme = onScheme
        }

        static func dismantleNSView(_ view: HostObserverView, coordinator _: ()) {
            view.windows.move(from: view.reported, to: nil)
        }
    }

    final class HostObserverView: NSView {
        let windows: HostWindows
        weak var reported: NSWindow?
        var onScheme: (ColorScheme) -> Void
        private var themeObserver: (any NSObjectProtocol)?

        init(windows: HostWindows, onScheme: @escaping (ColorScheme) -> Void) {
            self.windows = windows
            self.onScheme = onScheme
            super.init(frame: .zero)
            themeObserver = DistributedNotificationCenter.default().addObserver(
                forName: Notification.Name("AppleInterfaceThemeChangedNotification"), object: nil, queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated { self?.report() }
            }
        }

        @available(*, unavailable)
        required init?(coder _: NSCoder) {
            fatalError("HostObserverView is created in code")
        }

        isolated deinit {
            if let themeObserver { DistributedNotificationCenter.default().removeObserver(themeObserver) }
        }

        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            windows.move(from: reported, to: window)
            reported = window
            if window != nil { report() }
        }

        private func report() {
            onScheme(UserDefaults.standard.string(forKey: "AppleInterfaceStyle") == "Dark" ? .dark : .light)
        }
    }
#endif

import SwiftUI

#if canImport(UIKit)
    import UIKit

    typealias HostWindow = UIWindow
#elseif canImport(AppKit)
    import AppKit

    typealias HostWindow = NSWindow
#endif

@MainActor
final class HostWindows {
    private let windows = NSHashTable<HostWindow>.weakObjects()

    var presenting: HostWindow? {
        let all = windows.allObjects
        return all.first(where: \.isKeyWindow) ?? all.first
    }

    func move(from old: HostWindow?, to new: HostWindow?) {
        if let old { windows.remove(old) }
        if let new { windows.add(new) }
    }
}

#if canImport(UIKit)
    struct WindowReporter: UIViewRepresentable {
        let windows: HostWindows

        func makeUIView(context _: Context) -> ReportingView {
            ReportingView(windows: windows)
        }

        func updateUIView(_: ReportingView, context _: Context) {}

        static func dismantleUIView(_ view: ReportingView, coordinator _: ()) {
            view.windows.move(from: view.reported, to: nil)
        }
    }

    final class ReportingView: UIView {
        let windows: HostWindows
        weak var reported: UIWindow?

        init(windows: HostWindows) {
            self.windows = windows
            super.init(frame: .zero)
            isUserInteractionEnabled = false
        }

        @available(*, unavailable)
        required init?(coder _: NSCoder) {
            fatalError("ReportingView is created in code")
        }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            windows.move(from: reported, to: window)
            reported = window
        }
    }
#elseif canImport(AppKit)
    struct WindowReporter: NSViewRepresentable {
        let windows: HostWindows

        func makeNSView(context _: Context) -> ReportingView {
            ReportingView(windows: windows)
        }

        func updateNSView(_: ReportingView, context _: Context) {}

        static func dismantleNSView(_ view: ReportingView, coordinator _: ()) {
            view.windows.move(from: view.reported, to: nil)
        }
    }

    final class ReportingView: NSView {
        let windows: HostWindows
        weak var reported: NSWindow?

        init(windows: HostWindows) {
            self.windows = windows
            super.init(frame: .zero)
        }

        @available(*, unavailable)
        required init?(coder _: NSCoder) {
            fatalError("ReportingView is created in code")
        }

        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            windows.move(from: reported, to: window)
            reported = window
        }
    }
#endif

import SwiftUI

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

final class HostedView {
    #if canImport(UIKit)
        private let window: UIWindow
    #else
        private let window: NSWindow
        private let host: NSView
    #endif

    init(_ root: some View) {
        let frame = CGRect(x: 0, y: 0, width: 320, height: 480)
        #if canImport(UIKit)
            window = UIWindow(frame: frame)
            window.rootViewController = UIHostingController(rootView: root)
            window.isHidden = false
        #else
            host = NSHostingView(rootView: root)
            host.frame = frame
            window = NSWindow.offscreen(showing: host, size: frame.size)
        #endif
    }

    func layout() {
        #if canImport(UIKit)
            window.layoutIfNeeded()
        #else
            host.layoutSubtreeIfNeeded()
        #endif
    }

    func close() {
        #if canImport(UIKit)
            window.isHidden = true
        #else
            window.close()
        #endif
    }
}

#if !canImport(UIKit)
    final class OffscreenWindow: NSWindow {
        static let origin = CGPoint(x: -20_000, y: -20_000)

        override func setFrame(_ frameRect: NSRect, display flag: Bool) {
            super.setFrame(NSRect(origin: Self.origin, size: frameRect.size), display: flag)
        }

        override func setFrame(_ frameRect: NSRect, display displayFlag: Bool, animate _: Bool) {
            super.setFrame(NSRect(origin: Self.origin, size: frameRect.size), display: displayFlag, animate: false)
        }

        override func setFrameOrigin(_: NSPoint) {
            super.setFrameOrigin(Self.origin)
        }

        override func constrainFrameRect(_ frameRect: NSRect, to _: NSScreen?) -> NSRect {
            frameRect
        }
    }

    extension NSWindow {
        @discardableResult static func offscreen(showing view: NSView, size: CGSize) -> NSWindow {
            let window = OffscreenWindow(
                contentRect: CGRect(origin: OffscreenWindow.origin, size: size), styleMask: [.borderless], backing: .buffered,
                defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = view
            window.orderBack(nil)
            return window
        }
    }
#endif

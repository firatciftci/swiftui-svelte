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
            window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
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

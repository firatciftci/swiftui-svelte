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

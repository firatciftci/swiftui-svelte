import SwiftUI

struct NativeAnchors: PreferenceKey {
    static let defaultValue: [String: Anchor<CGRect>] = [:]

    static func reduce(value: inout [String: Anchor<CGRect>], nextValue: () -> [String: Anchor<CGRect>]) {
        value.merge(nextValue()) { $1 }
    }
}

extension View {
    public func svelteAnchor(_ name: String) -> some View {
        anchorPreference(key: NativeAnchors.self, value: .bounds) { [name: $0] }
    }
}

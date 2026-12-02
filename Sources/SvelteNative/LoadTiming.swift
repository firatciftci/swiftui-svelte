import SwiftUI

struct LoadTiming<Content: View>: View {
    let lazy: Bool
    @ViewBuilder let content: () -> Content
    @State private var appeared = false

    var body: some View {
        if lazy, !appeared {
            Color.clear.onAppear { appeared = true }
        } else {
            content()
        }
    }
}

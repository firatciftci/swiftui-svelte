import SwiftUI

struct SignalsTwin: View {
    @State private var tab = "catalog"

    var body: some View {
        TabView(selection: $tab) {
            Tab("Todos", systemImage: "checklist", value: "todos") { Color.clear }
            TabSection("Examples") {
                Tab("Catalog", systemImage: "square.grid.2x2", value: "catalog") {
                    NavigationStack {
                        SignalsTwinPage()
                            .navigationTitle("signals")
                            .navigationBarTitleDisplayMode(.inline)
                    }
                }
                Tab("Playground", systemImage: "sparkles", value: "playground") { Color.clear }
            }
            Tab("Settings", systemImage: "gearshape", value: "settings") { Color.clear }
        }
        .tabViewStyle(.sidebarAdaptable)
        .environment(\.locale, Locale(identifier: "en"))
    }
}

private struct SignalsTwinPage: View {
    @State private var scrolled: CGFloat = 0
    @State private var moved: CGSize = .zero
    @State private var swipes = 0
    @State private var mode = "native"

    var body: some View {
        VStack(spacing: 0) {
            VStack(spacing: 8) {
                Picker("Mode", selection: $mode) {
                    Text("Native signals").tag("native")
                    Text("Event handlers").tag("events")
                }
                .pickerStyle(.segmented)
                Text(
                    "With native signals, the card and the header follow your finger on the main thread. With event handlers, every frame of the drag and the scroll goes through JavaScript first."
                )
                .font(.footnote)
                .foregroundStyle(.secondary)
            }
            .padding()
            ZStack(alignment: .top) {
                ScrollView {
                    VStack(spacing: 12) {
                        ForEach(1...40, id: \.self) { row in
                            Text("Row \(row)").frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    .padding(EdgeInsets(top: 196, leading: 16, bottom: 16, trailing: 16))
                }
                .onScrollGeometryChange(
                    for: CGFloat.self, of: { $0.contentOffset.y + $0.contentInsets.top },
                    action: { _, y in scrolled = y }
                )
                .accessibilityIdentifier("signals-page")
                header
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
    }

    private var header: some View {
        VStack(spacing: 12) {
            Text("Swipe the card")
                .font(.title2)
                .bold()
                .foregroundStyle(.white)
                .opacity(Self.interpolate(scrolled, from: (0, 120), to: (1, 0)))
            Text("Swipes: \(swipes)")
                .font(.headline)
                .frame(width: 120, height: 72)
                .background(.white)
                .clipShape(.rect(cornerRadius: 12))
                .offset(moved)
                .rotationEffect(.degrees(moved.width / 12))
                .opacity(1 - min(max(abs(moved.width) / 300, 0), 0.6))
                .gesture(
                    DragGesture()
                        .onChanged { moved = $0.translation }
                        .onEnded { value in
                            if abs(value.translation.width) > 120 { swipes += 1 }
                            withAnimation(.bouncy) { moved = .zero }
                        }
                )
                .accessibilityIdentifier("signals-card")
        }
        .padding()
        .frame(maxWidth: .infinity)
        .frame(height: Self.interpolate(scrolled, from: (0, 160), to: (180, 88)))
        .background(.blue.gradient)
    }

    private static func interpolate(_ value: CGFloat, from input: (CGFloat, CGFloat), to output: (CGFloat, CGFloat)) -> CGFloat {
        let progress = min(max((value - input.0) / (input.1 - input.0), 0), 1)
        return output.0 + progress * (output.1 - output.0)
    }
}

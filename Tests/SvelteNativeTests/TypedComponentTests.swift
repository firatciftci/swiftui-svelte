#if canImport(AppKit)
    import AppKit
    import Foundation
    import SwiftUI
    import Testing

    @testable import SvelteNative

    private struct Gauge: Decodable {
        let value: Double
        let label: String
        var color: String?
    }

    @MainActor private final class Seen {
        var gauges: Array<String> = []
    }

    private let gaugeScript = """
        let names = 0;
        const named = new Map();
        const ops = [];
        const name = (text) => {
          if (!named.has(text)) { named.set(text, names++); ops.push(7, text); }
          return named.get(text);
        };
        const commit = () => __nativeCommit(JSON.stringify(ops.splice(0)));
        globalThis.change = (attribute, value) => { ops.push(4, 2, name(attribute), value); commit(); };
        globalThis.__svelteMount = (id) => {
          ops.push(0, 1, 4, id);
          ops.push(1, 1, 0, 2, name("dial"), 3, name("value"), 0.5, name("label"), "Fuel", name("color"), "dashboardAmber", 0);
          commit();
        };
        """

    @MainActor
    @Suite(.serialized)
    struct TypedComponentTests {
        private func render(_ seen: Seen) throws -> (SvelteRuntime, NSHostingView<SvelteView>) {
            let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
            try gaugeScript.write(to: url, atomically: true, encoding: .utf8)
            let gauge = NativeComponent("dial", of: Gauge.self, events: [Event("change", of: Double.self)]) { _, gauge in
                Color.clear.frame(width: 10, height: 10)
                    .onAppear { seen.gauges.append("\(gauge.label) \(gauge.value) \(gauge.color ?? "none")") }
                    .onChange(of: gauge.label) { seen.gauges.append("\(gauge.label) \(gauge.value) \(gauge.color ?? "none")") }
            }
            let runtime = SvelteRuntime(source: .bundle(url), components: [gauge])
            let host = NSHostingView(rootView: SvelteView(runtime: runtime))
            let window = NSWindow(
                contentRect: CGRect(x: 0, y: 0, width: 320, height: 480), styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            return (runtime, host)
        }

        @Test func ownsTheKeysOfItsAttributesStructAndItsEvents() {
            let gauge = NativeComponent("dial", of: Gauge.self, events: [Event("change", of: Double.self)]) { _, _ in EmptyView() }
            #expect(gauge.owned == ["value", "label", "color", "change"])
        }

        @Test func decodesItsAttributesAndReportsAMissingOne() async throws {
            let seen = Seen()
            let (runtime, host) = try render(seen)
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return seen.gauges == ["Fuel 0.5 dashboardAmber"]
            }
            #expect(runtime.store.node(2)?.attributes["color"] == nil)
            runtime.call("change", ["label", .null])
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return runtime.diagnostics.contains { $0.message == "<dial> needs the label attribute." }
            }
            runtime.call("change", ["value", "full"])
            runtime.call("change", ["label", "Oil"])
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return runtime.diagnostics.contains { $0.message == "<dial>'s value attribute should be a Double." }
            }
            runtime.call("change", ["value", 1])
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return seen.gauges.last == "Oil 1.0 dashboardAmber"
            }
            #expect(!runtime.diagnostics.contains { $0.attribute == "color" })
        }

        @Test func reportsAnActionPayloadThatDoesNotDecode() async throws {
            let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
            try mountScript.write(to: url, atomically: true, encoding: .utf8)
            let runtime = SvelteRuntime(source: .bundle(url))
            var saved: Array<Int> = []
            let id = runtime.mount(
                "default", props: "{}",
                actions: SvelteView.table([SvelteAction("save") { (count: Int) in saved.append(count) }]))
            runtime.call("__nativeAction", [JSONValue(Double(id)), "save", "3"])
            runtime.call("__nativeAction", [JSONValue(Double(id)), "save", #""three""#])
            try await eventually { !runtime.diagnostics.isEmpty }
            #expect(saved == [3])
            #expect(
                runtime.diagnostics.map(\.message) == [
                    "The save action's payload didn't decode, so the action didn't run. It should be an Int."
                ])
        }

        @Test func encodesAnyEncodablePropsAndRejectsOnesThatArentObjects() {
            struct Settings: Encodable {
                let count: Int
                let since: Date
            }
            let props = Props(Settings(count: 2, since: Date(timeIntervalSince1970: 0)))
            #expect(props.json == #"{"count":2,"since":"1970-01-01T00:00:00.000Z"}"#)
            #expect(props.problem == nil)
            let list = Props([1, 2])
            #expect(list.json == "{}")
            #expect(list.problem?.hasPrefix("SvelteView's props must encode as a JSON object") == true)
        }
    }
#endif

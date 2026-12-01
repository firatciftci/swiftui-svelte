import Foundation
import GameController
import JavaScriptCore
import Testing

@testable import SvelteNative

struct HardwareKeysTests {
    private func field(_ payload: JSONValue, _ name: String) -> JSONValue? {
        guard case let .object(fields) = payload else { return nil }
        return fields[name]
    }

    @Test func namesKeysTheWayTheWebDoes() {
        let cases: Array<((GCKeyCode, HardwareKeys.Modifiers), (key: String, code: String))> = [
            ((.keyA, []), ("a", "KeyA")),
            ((.keyA, [.shift]), ("A", "KeyA")),
            ((.one, []), ("1", "Digit1")),
            ((.one, [.shift]), ("!", "Digit1")),
            ((.slash, [.shift]), ("?", "Slash")),
            ((.leftArrow, []), ("ArrowLeft", "ArrowLeft")),
            ((.returnOrEnter, []), ("Enter", "Enter")),
            ((.spacebar, []), (" ", "Space")),
            ((.deleteOrBackspace, []), ("Backspace", "Backspace")),
            ((.F5, []), ("F5", "F5")),
            ((.leftGUI, [.meta]), ("Meta", "MetaLeft")),
            ((.rightShift, [.shift]), ("Shift", "ShiftRight")),
        ]
        for ((code, modifiers), (key, name)) in cases {
            let payload = HardwareKeys.payload(code, isPressed: true, modifiers: modifiers)
            #expect(field(payload, "key") == .string(key), "\(name)")
            #expect(field(payload, "code") == .string(name))
        }
        let up = HardwareKeys.payload(.keyZ, isPressed: false, modifiers: [.control, .alt])
        #expect(field(up, "type") == .string("keyup"))
        #expect(field(up, "ctrlKey") == .bool(true))
        #expect(field(up, "altKey") == .bool(true))
        #expect(field(up, "shiftKey") == .bool(false))
    }

    @Test func dispatchesKeysOnTheGlobalObject() async throws {
        let url = try #require(Bundle.module.url(forResource: "web", withExtension: "js", subdirectory: "Fixtures"))
        let runtime = SvelteRuntime(source: .bundle(url))
        runtime.start()
        _ = runtime.evaluate {
            $0.evaluateScript(
                """
                globalThis.keys = [];
                for (const type of ["keydown", "keyup"])
                  addEventListener(type, (event) => keys.push(`${event.type} ${event.key} ${event.code} ${event.shiftKey}`));
                """) != nil
        }
        runtime.receiveKey(.keyA, isPressed: true, modifiers: [.shift])
        runtime.receiveKey(.keyA, isPressed: false, modifiers: [])
        try await eventually { runtime.evaluate { $0.evaluateScript("keys.length")?.toInt32() } == 2 }
        #expect(
            runtime.evaluate { $0.evaluateScript("keys.join(', ')")?.toString() }
                == "keydown A KeyA true, keyup a KeyA false")
    }
}

import Testing

@testable import SvelteNative

@MainActor
struct ClockTests {
    @Test func keepsTheDeviceUptimeFromScripts() throws {
        let runtime = try runtime("")
        let now = { runtime.evaluate { $0.evaluateScript("__nativeNow()")?.toDouble() ?? -1 } ?? -1 }
        let first = now()
        let second = now()
        #expect(first >= 0)
        #expect(first < 60_000)
        #expect(second >= first)
    }
}

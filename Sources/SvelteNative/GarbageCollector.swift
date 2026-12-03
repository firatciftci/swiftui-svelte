import JavaScriptCore
import Synchronization

@_spi(Diagnostics) public nonisolated enum GarbageCollector {
    private static let collector = Mutex<@Sendable (JSGlobalContextRef) -> Void>({ JSGarbageCollect($0) })

    public static func install(_ collect: @escaping @Sendable (JSGlobalContextRef) -> Void) {
        collector.withLock { $0 = collect }
    }

    static func collect(_ context: JSGlobalContextRef) {
        collector.withLock { $0 }(context)
    }
}

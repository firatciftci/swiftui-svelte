import Foundation
import Synchronization

@_silgen_name("proc_pid_rusage")
private func processUsage(_ pid: Int32, _ flavor: Int32, _ buffer: UnsafeMutablePointer<rusage_info_t?>) -> Int32

enum Counters {
    static var instructions: UInt64 {
        var info = rusage_info_v6()
        let result = withUnsafeMutablePointer(to: &info) { pointer in
            pointer.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) {
                processUsage(getpid(), RUSAGE_INFO_V6, $0)
            }
        }
        return result == 0 ? info.ri_instructions : 0
    }

    static func megainstructions(since start: UInt64) -> String {
        String(format: "%.1f", Double(instructions &- start) / 1_000_000)
    }
}

nonisolated enum Allocations {
    private typealias Logger = @convention(c) (UInt32, UInt, UInt, UInt, UInt, UInt32) -> Void

    static let count = Atomic<UInt64>(0)

    static func install() {
        _ = count.load(ordering: .relaxed)
        guard let symbol = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "malloc_logger") else { return }
        let logger: Logger = { type, _, _, _, _, _ in
            if type & 2 != 0 { Self.count.add(1, ordering: .relaxed) }
        }
        symbol.assumingMemoryBound(to: Optional<Logger>.self).pointee = logger
    }
}

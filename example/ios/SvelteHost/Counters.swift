import Foundation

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

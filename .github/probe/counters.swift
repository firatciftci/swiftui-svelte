import Foundation

@_silgen_name("proc_pid_rusage")
private func processUsage(_ pid: Int32, _ flavor: Int32, _ buffer: UnsafeMutablePointer<rusage_info_t?>) -> Int32

var info = rusage_info_v6()
let result = withUnsafeMutablePointer(to: &info) { pointer in
    pointer.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) {
        processUsage(getpid(), RUSAGE_INFO_V6, $0)
    }
}
print("swift proc_pid_rusage result=\(result) instructions=\(info.ri_instructions) cycles=\(info.ri_cycles)")

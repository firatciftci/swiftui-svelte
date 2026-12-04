import Darwin
import JavaScriptCore
@_spi(Diagnostics) import SvelteNative
import os

@MainActor
enum DiagnosticsModule {
    private static let signposter = OSSignposter(subsystem: "dev.sveltenative.example", category: .pointsOfInterest)

    static func collectSynchronously() {
        guard let symbol = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "JSSynchronousGarbageCollectForDebugging") else { return }
        let collect = unsafeBitCast(symbol, to: (@convention(c) (JSContextRef?) -> Void).self)
        GarbageCollector.install { collect($0) }
    }

    static var module: NativeModule {
        NativeModule("diagnostics") {
            Function("memory") { () throws -> Double in
                malloc_zone_pressure_relief(nil, 0)
                var info = task_vm_info_data_t()
                var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
                let result = withUnsafeMutablePointer(to: &info) { pointer in
                    pointer.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
                        task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count)
                    }
                }
                guard result == KERN_SUCCESS else {
                    throw NativeModuleError(code: "memory", message: "Couldn't read the memory footprint.")
                }
                return Double(info.phys_footprint) / 1_048_576
            }
            Function("instructions") { () -> Double in
                Double(Counters.instructions)
            }
            Function("frame") { () async -> Double in
                Double(await FrameProbe.nextCommit())
            }
            Function("settle") { (milliseconds: Double) async -> Array<Double> in
                let deadline = ContinuousClock.now + .milliseconds(milliseconds)
                let frame = await FrameProbe.nextCommit()
                try? await Task.sleep(until: deadline)
                return [Double(frame), Double(Counters.instructions)]
            }
            Function("allocations") { () -> Double in
                Double(Allocations.count.load(ordering: .relaxed))
            }
            Function("scroll") { (distance: Double, seconds: Double) async -> String in
                await FrameProbe.scroll(distance: distance, seconds: seconds)
            }
            Function("mark") { (name: String) in
                signposter.emitEvent("bench", "\(name, privacy: .public)")
            }
        }
    }
}

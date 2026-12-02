import Darwin
import QuartzCore
import UIKit
import os

@_silgen_name("proc_pid_rusage")
private func processUsage(_ pid: Int32, _ flavor: Int32, _ buffer: UnsafeMutablePointer<rusage_info_t?>) -> Int32

final class FirstFrameMetrics: NSObject {
    private static var shared: FirstFrameMetrics?
    private static let signposter = OSSignposter(subsystem: "dev.sveltenative.example", category: .pointsOfInterest)
    private var link: CADisplayLink?
    private var frames = 0
    private var first: Int?
    private var report = ""
    private var images: Array<Array<UInt8>> = []

    static func start() {
        guard ProcessInfo.processInfo.arguments.contains("-FirstFrameMetrics") else { return }
        let metrics = FirstFrameMetrics()
        let link = CADisplayLink(target: metrics, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        metrics.link = link
        shared = metrics
    }

    @objc private func tick() {
        frames += 1
        guard let window = Self.window else { return }
        if first == nil, Self.containsNavigationBar(window) { first = frames == 1 ? 1 : frames + 1 }
        guard let first, frames >= first else { return }
        if frames == first { measure() }
        if (frames - first).isMultiple(of: 6) { images.append(Self.pixels(of: window)) }
        guard frames - first > 180 else { return }
        link?.invalidate()
        let last = Self.pixels(of: window)
        let changes = images.map { Self.differences($0, last) }
        print("FIRSTFRAME \(report) first=\(changes.first ?? -1) most=\(changes.max() ?? -1) pixels=\(last.count / 4)")
        exit(0)
    }

    private func measure() {
        let instructions = Self.instructions
        Self.signposter.emitEvent("First frame")
        report = "instructions=\(instructions) milliseconds=\(Self.millisecondsSinceLaunch) frame=\(frames)"
        guard ProcessInfo.processInfo.arguments.contains("-ExitAtFirstFrame") else { return }
        print("FIRSTFRAME \(report)")
        exit(0)
    }

    private static var window: UIWindow? {
        UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows).first
    }

    private static func containsNavigationBar(_ view: UIView) -> Bool {
        view is UINavigationBar || view.subviews.contains { containsNavigationBar($0) }
    }

    private static var instructions: UInt64 {
        var info = rusage_info_v6()
        let result = withUnsafeMutablePointer(to: &info) { pointer in
            pointer.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) { processUsage(getpid(), RUSAGE_INFO_V6, $0) }
        }
        return result == 0 ? info.ri_instructions : 0
    }

    private static var millisecondsSinceLaunch: Double {
        var process = kinfo_proc()
        var size = MemoryLayout<kinfo_proc>.stride
        var name: Array<Int32> = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
        guard sysctl(&name, 4, &process, &size, nil, 0) == 0 else { return 0 }
        var now = timeval()
        gettimeofday(&now, nil)
        let start = process.kp_proc.p_starttime
        return Double(now.tv_sec - start.tv_sec) * 1000 + Double(now.tv_usec - start.tv_usec) / 1000
    }

    private static func pixels(of window: UIWindow) -> Array<UInt8> {
        let size = window.bounds.size
        let width = Int(size.width)
        let height = Int(size.height)
        var bytes = Array<UInt8>(repeating: 0, count: width * height * 4)
        bytes.withUnsafeMutableBytes { buffer in
            guard
                let context = CGContext(
                    data: buffer.baseAddress,
                    width: width,
                    height: height,
                    bitsPerComponent: 8,
                    bytesPerRow: width * 4,
                    space: CGColorSpaceCreateDeviceRGB(),
                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
                )
            else { return }
            UIGraphicsPushContext(context)
            context.translateBy(x: 0, y: size.height)
            context.scaleBy(x: 1, y: -1)
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
            UIGraphicsPopContext()
        }
        return bytes
    }

    private static func differences(_ first: Array<UInt8>, _ second: Array<UInt8>) -> Int {
        guard first.count == second.count else { return -1 }
        var count = 0
        var index = 0
        while index + 3 < first.count {
            let red = abs(Int(first[index]) - Int(second[index]))
            let green = abs(Int(first[index + 1]) - Int(second[index + 1]))
            let blue = abs(Int(first[index + 2]) - Int(second[index + 2]))
            if max(red, green, blue) > 8 { count += 1 }
            index += 4
        }
        return count
    }
}

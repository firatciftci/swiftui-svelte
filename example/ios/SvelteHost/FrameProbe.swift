import QuartzCore
import UIKit

enum FrameProbe {
    static func nextCommit() async -> UInt64 {
        await withCheckedContinuation { continuation in
            let activity = CFRunLoopActivity.beforeWaiting.rawValue
            let observer = CFRunLoopObserverCreateWithHandler(nil, activity, false, CFIndex.max) { _, _ in
                continuation.resume(returning: Counters.instructions)
            }
            CFRunLoopAddObserver(CFRunLoopGetMain(), observer, .commonModes)
        }
    }

    static func scroll(distance: Double, seconds: Double) async -> String {
        guard let view = largestScrollView() else { return "{}" }
        let top = -view.adjustedContentInset.top
        let bottom = max(top, view.contentSize.height + view.adjustedContentInset.bottom - view.bounds.height)
        view.contentOffset.y = top
        let driver = ScrollDriver(view: view, from: top, to: min(top + distance, bottom), seconds: seconds)
        let report = await driver.run()
        view.contentOffset.y = top
        return report
    }

    private static func largestScrollView() -> UIScrollView? {
        let windows = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }
        var best: UIScrollView?
        var queue: Array<UIView> = windows
        while let view = queue.popLast() {
            queue.append(contentsOf: view.subviews)
            guard let scroll = view as? UIScrollView, !scroll.isHidden, scroll.contentSize.height > scroll.bounds.height else { continue }
            if scroll.contentSize.height > best?.contentSize.height ?? 0 { best = scroll }
        }
        return best
    }
}

private final class ScrollDriver: NSObject {
    private let view: UIScrollView
    private let from: CGFloat
    private let to: CGFloat
    private let seconds: Double
    private var start: CFTimeInterval = 0
    private var last: CFTimeInterval = 0
    private var hitches: Double = 0
    private var frames = 0
    private var instructions: UInt64 = 0
    private var allocations: UInt64 = 0
    private var continuation: CheckedContinuation<String, Never>?

    init(view: UIScrollView, from: CGFloat, to: CGFloat, seconds: Double) {
        self.view = view
        self.from = from
        self.to = to
        self.seconds = seconds
    }

    func run() async -> String {
        await withCheckedContinuation { continuation in
            self.continuation = continuation
            instructions = Counters.instructions
            allocations = Allocations.count.load(ordering: .relaxed)
            CADisplayLink(target: self, selector: #selector(tick)).add(to: .main, forMode: .common)
        }
    }

    @objc private func tick(_ link: CADisplayLink) {
        if start == 0 {
            start = link.timestamp
            last = link.timestamp
            return
        }
        let interval = link.timestamp - last
        let expected = link.duration
        if interval > expected * 1.5 { hitches += interval - expected }
        last = link.timestamp
        frames += 1
        let progress = min((link.timestamp - start) / seconds, 1)
        view.contentOffset.y = from + (to - from) * progress
        guard progress >= 1 else { return }
        link.invalidate()
        let minstr = Double(Counters.instructions &- instructions) / 1_000_000
        let allocs = Allocations.count.load(ordering: .relaxed) &- allocations
        let elapsed = link.timestamp - start
        continuation?.resume(
            returning: String(
                format: #"{"minstr":%.1f,"hitchMs":%.1f,"hitchRatio":%.1f,"frames":%d,"points":%.0f,"allocs":%llu}"#,
                minstr, hitches * 1000, hitches * 1000 / elapsed, frames, to - from, allocs))
        continuation = nil
    }
}

import SwiftUI
import Testing

@testable import SvelteNative

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

@MainActor
@Suite(.serialized)
struct ShareTests {
    @Test func presentsFromAWindowThatShowsTheRuntime() async throws {
        let runtime = try SvelteNativeTests.runtime(mountScript)
        let other = try SvelteNativeTests.runtime(mountScript)
        let frame = CGRect(x: 0, y: 0, width: 200, height: 200)
        #if canImport(UIKit)
            let window = UIWindow(frame: frame)
            window.rootViewController = UIHostingController(rootView: SvelteView(runtime: runtime))
            window.isHidden = false
            let layout = { window.layoutIfNeeded() }
        #else
            let host = NSHostingView(rootView: SvelteView(runtime: runtime))
            host.frame = frame
            let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            let layout = { host.layoutSubtreeIfNeeded() }
        #endif
        try await eventually {
            layout()
            return runtime.windows.presenting === window
        }
        #expect(other.windows.presenting == nil)
        #if canImport(UIKit)
            window.rootViewController = nil
            window.isHidden = true
        #else
            window.contentView = nil
            window.close()
        #endif
        try await eventually { runtime.windows.presenting == nil }
    }

    #if canImport(UIKit)
        @Test func setsTheSubjectThroughTheItemSource() {
            let controller = UIActivityViewController(activityItems: [], applicationActivities: nil)
            let item = ShareItemSource("Hello", subject: "Greetings")
            #expect(item.activityViewControllerPlaceholderItem(controller) as? String == "Hello")
            #expect(item.activityViewController(controller, itemForActivityType: .mail) as? String == "Hello")
            #expect(item.activityViewController(controller, subjectForActivityType: .mail) == "Greetings")
            #expect(ShareItemSource("Hi", subject: nil).activityViewController(controller, subjectForActivityType: .mail).isEmpty)
        }
    #else
        @Test func reportsADismissedPickerAsNotCompleted() async {
            let outcome = ShareOutcome(subject: nil)
            let picker = NSSharingServicePicker(items: ["Hello"])
            async let completed = outcome.wait()
            await Task.yield()
            outcome.sharingServicePicker(picker, didChoose: nil)
            #expect(await completed == false)
        }

        @Test func reportsCompletionOnlyWhenTheServiceShares() async throws {
            let service = try #require(NSSharingService(named: .composeEmail))
            let picker = NSSharingServicePicker(items: ["Hello"])
            let shared = ShareOutcome(subject: "Greetings")
            async let isShared = shared.wait()
            await Task.yield()
            shared.sharingServicePicker(picker, didChoose: service)
            #expect(service.subject == "Greetings")
            #expect(shared.sharingServicePicker(picker, delegateFor: service) === shared)
            shared.sharingService(service, didShareItems: ["Hello"])
            #expect(await isShared == true)

            let failed = ShareOutcome(subject: nil)
            async let isFailed = failed.wait()
            await Task.yield()
            failed.sharingServicePicker(picker, didChoose: service)
            failed.sharingService(service, didFailToShareItems: ["Hello"], error: CancellationError())
            #expect(await isFailed == false)
        }
    #endif
}

#if os(iOS) || os(visionOS)
    import UIKit

    final class ShareItemSource: NSObject, UIActivityItemSource {
        private let item: Any
        private let subject: String?

        init(_ item: Any, subject: String?) {
            self.item = item
            self.subject = subject
        }

        func activityViewControllerPlaceholderItem(_: UIActivityViewController) -> Any {
            item
        }

        func activityViewController(_: UIActivityViewController, itemForActivityType _: UIActivity.ActivityType?) -> Any? {
            item
        }

        func activityViewController(_: UIActivityViewController, subjectForActivityType _: UIActivity.ActivityType?) -> String {
            subject ?? ""
        }
    }
#elseif os(macOS)
    import AppKit

    final class ShareOutcome: NSObject, NSSharingServicePickerDelegate, NSSharingServiceDelegate {
        private let subject: String?
        private var continuation: CheckedContinuation<Bool, Never>?
        private var result: Bool?

        init(subject: String?) {
            self.subject = subject
        }

        func wait() async -> Bool {
            if let result { return result }
            return await withCheckedContinuation { continuation = $0 }
        }

        func sharingServicePicker(_: NSSharingServicePicker, didChoose service: NSSharingService?) {
            guard let service else {
                finish(false)
                return
            }
            if let subject { service.subject = subject }
        }

        func sharingServicePicker(_: NSSharingServicePicker, delegateFor _: NSSharingService) -> (any NSSharingServiceDelegate)? {
            self
        }

        func sharingService(_: NSSharingService, didShareItems _: Array<Any>) {
            finish(true)
        }

        func sharingService(_: NSSharingService, didFailToShareItems _: Array<Any>, error _: any Error) {
            finish(false)
        }

        private func finish(_ completed: Bool) {
            guard result == nil else { return }
            result = completed
            continuation?.resume(returning: completed)
            continuation = nil
        }
    }
#endif

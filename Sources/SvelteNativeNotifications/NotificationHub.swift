import Foundation
import SvelteNative
import UserNotifications

#if canImport(UIKit)
    import UIKit
#else
    import AppKit
#endif

final class NotificationHub: NSObject {
    static let shared = NotificationHub()
    static let defaultAction = UNNotificationDefaultActionIdentifier
    static let dismissAction = UNNotificationDismissActionIdentifier

    var isInstalled = false
    var presentation: UNNotificationPresentationOptions = [.banner, .list, .sound]
    var openURL: (URL) -> Void = { SvelteView.open($0) }
    var register: () -> Void = {
        #if canImport(UIKit)
            UIApplication.shared.registerForRemoteNotifications()
        #else
            NSApplication.shared.registerForRemoteNotifications()
        #endif
    }

    private var receivers: [UUID: AsyncStream<NotificationContent>.Continuation] = [:]
    private var tappers: [UUID: AsyncStream<NotificationTap>.Continuation] = [:]
    private var unreadTaps: Array<NotificationTap> = []
    private var tokenRequests: Array<CheckedContinuation<String, any Error>> = []

    func requireInstalled() throws(NativeModuleError) {
        guard !isInstalled else { return }
        throw NativeModuleError(
            code: "unavailable",
            message:
                "Notifications need SvelteNotificationsDelegate. Add it with @UIApplicationDelegateAdaptor, or call SvelteNotifications.install() when the app launches."
        )
    }

    func received() -> AsyncStream<NotificationContent> {
        let (stream, continuation) = AsyncStream.makeStream(of: NotificationContent.self)
        let id = UUID()
        receivers[id] = continuation
        continuation.onTermination = { [weak self] _ in Task { @MainActor in self?.receivers[id] = nil } }
        return stream
    }

    func taps() -> AsyncStream<NotificationTap> {
        let (stream, continuation) = AsyncStream.makeStream(of: NotificationTap.self)
        let id = UUID()
        tappers[id] = continuation
        continuation.onTermination = { [weak self] _ in Task { @MainActor in self?.tappers[id] = nil } }
        for tap in unreadTaps { continuation.yield(tap) }
        unreadTaps = []
        return stream
    }

    func receive(_ content: NotificationContent) {
        for receiver in receivers.values { receiver.yield(content) }
    }

    func tap(_ content: NotificationContent, action: String) {
        if action == Self.defaultAction, let url = content.url.flatMap(URL.init(string:)) { openURL(url) }
        let name =
            switch action {
            case Self.defaultAction: "default"
            case Self.dismissAction: "dismiss"
            default: action
            }
        let tap = NotificationTap(notification: content, action: name)
        guard !tappers.isEmpty else {
            unreadTaps.append(tap)
            return
        }
        for tapper in tappers.values { tapper.yield(tap) }
    }

    func token() async throws -> String {
        try await withCheckedThrowingContinuation { continuation in
            tokenRequests.append(continuation)
            if tokenRequests.count == 1 { register() }
        }
    }

    func registered(_ token: Data) {
        resolveTokens(.success(token.map { String(format: "%02x", $0) }.joined()))
    }

    func failed(_ error: any Error) {
        resolveTokens(.failure(NativeModuleError(code: "registrationFailed", message: error.localizedDescription)))
    }

    private func resolveTokens(_ result: Result<String, any Error>) {
        let requests = tokenRequests
        tokenRequests = []
        for request in requests { request.resume(with: result) }
    }
}

extension NotificationHub: @MainActor UNUserNotificationCenterDelegate {
    func userNotificationCenter(
        _: UNUserNotificationCenter, willPresent notification: UNNotification,
        withCompletionHandler completion: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        receive(NotificationContent(notification))
        completion(presentation)
    }

    func userNotificationCenter(
        _: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completion: @escaping () -> Void
    ) {
        tap(NotificationContent(response.notification), action: response.actionIdentifier)
        completion()
    }
}

#if canImport(UIKit)
    public final class SvelteNotificationsDelegate: NSObject, UIApplicationDelegate {
        public func application(
            _: UIApplication, didFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]? = nil
        ) -> Bool {
            SvelteNotifications.install()
            return true
        }

        public func application(_: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
            SvelteNotifications.registered(deviceToken: deviceToken)
        }

        public func application(_: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: any Error) {
            SvelteNotifications.failedToRegister(error)
        }
    }
#else
    public final class SvelteNotificationsDelegate: NSObject, NSApplicationDelegate {
        public func applicationDidFinishLaunching(_: Notification) {
            SvelteNotifications.install()
        }

        public func application(_: NSApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
            SvelteNotifications.registered(deviceToken: deviceToken)
        }

        public func application(_: NSApplication, didFailToRegisterForRemoteNotificationsWithError error: any Error) {
            SvelteNotifications.failedToRegister(error)
        }
    }
#endif

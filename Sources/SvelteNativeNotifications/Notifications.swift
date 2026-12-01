import Foundation
import SvelteNative
import UserNotifications

nonisolated public enum SvelteNotifications: Sendable {
    public static var module: NativeModule {
        NativeModule("notifications") {
            Function("permission") { () async -> String in
                await NotificationPermission.name(of: UNUserNotificationCenter.current().notificationSettings().authorizationStatus)
            }
            Function("requestPermission") { (options: NotificationPermission.Options?) async throws -> Bool in
                try await UNUserNotificationCenter.current().requestAuthorization(
                    options: options?.authorization ?? [.alert, .sound, .badge])
            }
            Function("registerForRemoteNotifications") { () async throws -> String in
                try NotificationHub.shared.requireInstalled()
                return try await NotificationHub.shared.token()
            }
            Function("schedule") { (notification: ScheduledNotification) async throws -> String in
                let request = try notification.request()
                try await UNUserNotificationCenter.current().add(request)
                return request.identifier
            }
            Function("cancel") { (id: String) in
                UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [id])
                UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [id])
            }
            Function("received") { () throws -> AsyncStream<NotificationContent> in
                try NotificationHub.shared.requireInstalled()
                return NotificationHub.shared.received()
            }
            Function("tapped") { () throws -> AsyncStream<NotificationTap> in
                try NotificationHub.shared.requireInstalled()
                return NotificationHub.shared.taps()
            }
        }
    }

    @MainActor public static var presentation: UNNotificationPresentationOptions {
        get { NotificationHub.shared.presentation }
        set { NotificationHub.shared.presentation = newValue }
    }

    @MainActor public static func install() {
        UNUserNotificationCenter.current().delegate = NotificationHub.shared
        NotificationHub.shared.isInstalled = true
    }

    @MainActor public static func registered(deviceToken: Data) {
        NotificationHub.shared.registered(deviceToken)
    }

    @MainActor public static func failedToRegister(_ error: any Error) {
        NotificationHub.shared.failed(error)
    }
}

nonisolated enum NotificationPermission {
    struct Options: Decodable {
        var alert: Bool?
        var sound: Bool?
        var badge: Bool?
        var provisional: Bool?

        var authorization: UNAuthorizationOptions {
            var options: UNAuthorizationOptions = []
            if alert ?? true { options.insert(.alert) }
            if sound ?? true { options.insert(.sound) }
            if badge ?? true { options.insert(.badge) }
            if provisional ?? false { options.insert(.provisional) }
            return options
        }
    }

    static func name(of status: UNAuthorizationStatus) -> String {
        switch status {
        case .authorized: "granted"
        case .denied: "denied"
        case .provisional: "provisional"
        case .ephemeral: "ephemeral"
        case .notDetermined: "notDetermined"
        @unknown default: "notDetermined"
        }
    }
}

nonisolated struct ScheduledNotification: Decodable {
    var id: String?
    let title: String
    var subtitle: String?
    var body: String?
    var url: String?
    var data: JSONValue?
    var after: Double?

    func request() throws -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = title
        content.subtitle = subtitle ?? ""
        content.body = body ?? ""
        content.sound = .default
        var info: [String: Any] = [:]
        if let data {
            guard case .object = data, let object = try JSONSerialization.jsonObject(with: JSONEncoder().encode(data)) as? [String: Any]
            else {
                throw NativeModuleError(code: "invalidArguments", message: "data must be an object.")
            }
            info = object
        }
        if let url { info["url"] = url }
        content.userInfo = info
        let trigger = after.flatMap { $0 > 0 ? UNTimeIntervalNotificationTrigger(timeInterval: $0, repeats: false) : nil }
        return UNNotificationRequest(identifier: id ?? UUID().uuidString, content: content, trigger: trigger)
    }
}

nonisolated struct NotificationContent: Encodable, Equatable, Sendable {
    let id: String
    let title: String
    let subtitle: String
    let body: String
    let url: String?
    let data: JSONValue

    init(id: String, title: String, subtitle: String, body: String, userInfo: [AnyHashable: Any]) {
        self.id = id
        self.title = title
        self.subtitle = subtitle
        self.body = body
        var fields: [String: Any] = [:]
        for case let (key as String, value) in userInfo where key != "aps" { fields[key] = value }
        url = fields["url"] as? String
        data =
            JSONSerialization.isValidJSONObject(fields)
            ? (try? JSONSerialization.data(withJSONObject: fields)).flatMap { try? JSONDecoder().decode(JSONValue.self, from: $0) } ?? [:]
            : [:]
    }

    init(_ notification: UNNotification) {
        let content = notification.request.content
        self.init(
            id: notification.request.identifier, title: content.title, subtitle: content.subtitle, body: content.body,
            userInfo: content.userInfo)
    }
}

nonisolated struct NotificationTap: Encodable, Equatable, Sendable {
    let notification: NotificationContent
    let action: String
}

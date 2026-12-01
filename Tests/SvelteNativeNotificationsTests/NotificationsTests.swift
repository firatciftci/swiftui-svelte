import Foundation
import SvelteNative
import Testing

@testable import SvelteNativeNotifications

@MainActor
struct NotificationsTests {
    @Test func readsTheLinkAndDataFromAPushPayload() {
        let content = NotificationContent(
            id: "n1", title: "Order shipped", subtitle: "", body: "Arrives Friday",
            userInfo: ["aps": ["alert": "Order shipped"], "url": "sveltehost://orders/7", "order": 7])
        #expect(content.url == "sveltehost://orders/7")
        #expect(content.data == ["url": "sveltehost://orders/7", "order": 7])
    }

    @Test func opensTheLinkOfATappedNotificationAndReportsTheTap() async {
        let hub = NotificationHub()
        var opened: Array<URL> = []
        hub.openURL = { opened.append($0) }
        let content = NotificationContent(
            id: "n1", title: "Order shipped", subtitle: "", body: "", userInfo: ["url": "sveltehost://orders/7"])
        hub.tap(content, action: NotificationHub.defaultAction)
        hub.tap(content, action: NotificationHub.dismissAction)
        #expect(opened == [URL(string: "sveltehost://orders/7")])
        var taps = hub.taps().makeAsyncIterator()
        #expect(await taps.next() == NotificationTap(notification: content, action: "default"))
        #expect(await taps.next() == NotificationTap(notification: content, action: "dismiss"))
    }

    @Test func sendsReceivedNotificationsToEveryReader() async {
        let hub = NotificationHub()
        var first = hub.received().makeAsyncIterator()
        var second = hub.received().makeAsyncIterator()
        let content = NotificationContent(id: "n2", title: "Hi", subtitle: "", body: "", userInfo: [:])
        hub.receive(content)
        #expect(await first.next() == content)
        #expect(await second.next() == content)
    }

    @Test func resolvesTheTokenRequestWithTheDeviceToken() async throws {
        let hub = NotificationHub()
        hub.register = { hub.registered(Data([0x0a, 0xff, 0x01])) }
        #expect(try await hub.token() == "0aff01")
        hub.register = { hub.failed(URLError(.notConnectedToInternet)) }
        await #expect(throws: NativeModuleError.self) { try await hub.token() }
    }
}

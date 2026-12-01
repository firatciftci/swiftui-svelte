# Notifications

`@sveltenative/swiftui-notifications` asks for permission to notify, schedules local notifications, registers for push notifications, and reports the notifications that arrive and the ones the user taps. It ships apart from the core library, so apps without notifications don't carry it. It has two parts at the same version as `@sveltenative/swiftui`: the `SvelteNativeNotifications` Swift product and the `@sveltenative/swiftui-notifications` npm package.

## Setup

In Xcode, select the app target, and under **Frameworks, Libraries, and Embedded Content**, add `SvelteNativeNotifications` from the SvelteNative package. Add `SvelteNotificationsDelegate` to the app, and pass the module to `SvelteView`:

```swift
import SvelteNative
import SvelteNativeNotifications
import SwiftUI

@main
struct MyApp: App {
    @UIApplicationDelegateAdaptor(SvelteNotificationsDelegate.self) private var notifications

    var body: some Scene {
        WindowGroup {
            SvelteView(source: .bundle(bundleURL), modules: [SvelteNotifications.module])
        }
    }
}
```

On macOS, use `@NSApplicationDelegateAdaptor`. The delegate makes the app the notification center's delegate when it launches, so it hears about taps that launch it, and it passes the push token along. If the app has its own delegate, call `SvelteNotifications.install()` in `application(_:didFinishLaunchingWithOptions:)` instead, and forward the token callbacks to `SvelteNotifications.registered(deviceToken:)` and `SvelteNotifications.failedToRegister(_:)`. Without either, `registerForRemoteNotifications`, `received`, and `tapped` reject with `unavailable`.

Install the npm package:

```sh
npm install @sveltenative/swiftui-notifications
```

## Asking for permission

`permission()` reads whether the app may notify without asking, and resolves with `granted`, `denied`, `provisional`, `ephemeral`, or `notDetermined`. `requestPermission()` asks, and resolves with whether the user allowed it. iOS asks only once, so later calls resolve with the first answer. It asks for alerts, sounds, and badges unless you turn some off, and `provisional: true` delivers quietly to Notification Center without asking:

```ts
import { notifications } from "@sveltenative/swiftui-notifications";

if ((await notifications.permission()) === "notDetermined") {
  await notifications.requestPermission({ badge: false });
}
```

## Local notifications

`schedule` shows a notification `after` seconds from now, or right away without `after`, and resolves with its `id`. Tapping it opens `url`, and `data` arrives with it. `cancel(id)` cancels a notification that hasn't shown yet and removes one that has:

```ts
const id = await notifications.schedule({
  title: "Time to stretch",
  body: "You've been sitting for an hour.",
  url: "myapp://routines/stretch",
  after: 3600,
});
```

## Push notifications

Add the Push Notifications capability to the app target, then call `registerForRemoteNotifications()`. It resolves with the device token as a hex string to send to your server, and rejects with `registrationFailed` when APNs can't register the device. Put the `url` at the top level of the payload, beside `aps`:

```json
{
  "aps": { "alert": { "title": "Order shipped" } },
  "url": "myapp://orders/7",
  "order": 7
}
```

## Notifications that arrive and taps

`received()` yields each notification that arrives while the app is open, and `tapped()` yields each tap as `{ notification, action }`. `action` is `default` for a tap on the notification, `dismiss` when the user dismissed it, or the identifier of the action they chose. A tap that launches the app waits for the first `tapped()` reader. Each notification has its `id`, `title`, `subtitle`, `body`, `url`, and `data`, which holds the payload's fields other than `aps`. Pass an `AbortSignal` as the last argument to stop reading:

```svelte
<script lang="ts">
  import { notifications } from "@sveltenative/swiftui-notifications";

  let latest = $state("");

  $effect(() => {
    const controller = new AbortController();
    void (async () => {
      for await (const notification of notifications.received(
        controller.signal,
      ))
        latest = notification.title;
    })();
    return () => controller.abort();
  });
</script>
```

While the app is open, a notification still shows a banner, appears in Notification Center, and plays its sound. To show it only in the app, set `SvelteNotifications.presentation = []` in Swift.

## Opening a notification's link

A tap on a notification with a `url` opens it as a deep link, through `onOpenURL`, as a link from another app would, even when the tap launches the app. [Deep links and restoring navigation](environment.md#deep-links-and-restoring-navigation) covers matching it to a screen.

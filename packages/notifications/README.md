# @sveltenative/swiftui-notifications

Notifications for [Svelte Native](https://github.com/sveltenative/sveltenative): permission, local and push notifications, and the notifications that arrive and the taps on them.

```ts
import { notifications } from "@sveltenative/swiftui-notifications";

await notifications.requestPermission();
await notifications.schedule({
  title: "Time to stretch",
  url: "myapp://routines/stretch",
  after: 3600,
});
```

The module and its types are exported by this package, and the `SvelteNativeNotifications` product of the SvelteNative Swift package implements it; install both at the same version as `@sveltenative/swiftui`.

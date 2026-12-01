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

This package exports the module and its types, and the `SvelteNativeNotifications` product of the SvelteNative Swift package implements it. Install both at the same version as `@sveltenative/swiftui`. [Notifications](https://github.com/sveltenative/sveltenative/blob/main/docs/notifications.md) covers the setup and every option.

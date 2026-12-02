<script lang="ts">
  import type { NotificationPermission } from "@sveltenative/swiftui-notifications";
  import { notifications } from "@sveltenative/swiftui-notifications";

  let permission: NotificationPermission | "unknown" | "unavailable" =
    $state("unknown");
  const arrived: Array<string> = $state([]);
  let lastTap = $state("none");

  async function refresh(): Promise<boolean> {
    try {
      permission = await notifications.permission();
      return true;
    } catch {
      permission = "unavailable";
      return false;
    }
  }

  async function allow() {
    await notifications.requestPermission();
    await refresh();
  }

  async function notify() {
    await notifications.schedule({
      title: "A to-do is waiting",
      body: "Render Svelte with SwiftUI",
      url: "sveltehost://todos/2",
      after: 2,
    });
  }

  async function each<T>(values: AsyncIterable<T>, body: (value: T) => void) {
    for await (const value of values) body(value);
  }

  async function listen(signal: AbortSignal) {
    if (!(await refresh())) return;
    await Promise.all([
      each(notifications.received(signal), (notification) =>
        arrived.push(notification.id),
      ),
      each(notifications.tapped(signal), (tap) => (lastTap = tap.action)),
    ]);
  }

  $effect(() => {
    const controller = new AbortController();
    void listen(controller.signal).catch(() => {});
    return () => controller.abort();
  });
</script>

<vstack spacing={12} padding alignment="leading">
  <button onclick={allow}>Allow notifications</button>
  <button onclick={notify}>Notify me in 2 seconds</button>
  <txt>Permission: {permission}</txt>
  <txt>Arrived while open: {arrived.length}</txt>
  <txt>Last tap: {lastTap}</txt>
</vstack>

<script lang="ts">
  import type { NotificationPermission } from "@sveltenative/swiftui-notifications";
  import { notifications } from "@sveltenative/swiftui-notifications";

  let permission: NotificationPermission | "unknown" | "unavailable" =
    $state("unknown");
  const arrived: Array<string> = $state([]);
  let lastTap = $state("none");
  let scheduled = $state(0);
  let error = $state("none");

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
    try {
      await notifications.schedule({
        title: "A to-do is waiting",
        body: "Render Svelte with SwiftUI",
        url: "sveltehost://todos/2",
        after: 2,
      });
      scheduled += 1;
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }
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
  <p>Permission: {permission}</p>
  <p>Arrived while open: {arrived.length}</p>
  <p>Scheduled: {scheduled}</p>
  <p>Last error: {error}</p>
  <p>Last tap: {lastTap}</p>
</vstack>

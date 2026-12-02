<script lang="ts">
  import { Router } from "@sveltenative/swiftui/kit";

  $effect(() => {
    document.documentElement.dataset.hydrated = "";
  });
</script>

<Router
  tabs={[
    { href: "/", title: "Inbox", symbol: "tray" },
    { href: "/settings", title: "Settings", symbol: "gearshape" },
  ]}
/>

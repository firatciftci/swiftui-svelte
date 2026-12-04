<script lang="ts">
  import { Router } from "@sveltenative/core/kit";
  import { goto } from "@sveltenative/core/kit/navigation";

  $effect(() => {
    Object.assign(globalThis, { appGoto: goto });
    document.documentElement.dataset.hydrated = "";
  });
</script>

<Router
  tabs={[
    { href: "/", title: "Inbox", icon: "sf:tray" },
    { href: "/settings", title: "Settings", icon: "settings" },
  ]}
/>

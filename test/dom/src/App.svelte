<script lang="ts">
  import { Router } from "@sveltenative/core/kit";

  $effect(() => {
    document.documentElement.dataset.hydrated = "";
  });
</script>

<Router
  tabs={[
    { href: "/", title: "Inbox" },
    { href: "/settings", title: "Settings" },
  ]}
/>

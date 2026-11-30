<script lang="ts">
  import { Router } from "@sveltenative/swiftui/kit";
</script>

<Router
  tabs={[
    { href: "/", title: "Home", symbol: "house" },
    { href: "/files", title: "Files", symbol: "folder", badge: 2 },
    { href: "/items/3", title: "Third", role: "search" },
  ]}
/>

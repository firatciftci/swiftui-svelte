<script lang="ts">
  import { Router } from "@sveltenative/swiftui/kit";
</script>

<Router
  tabs={[
    { href: "/", title: "Home", icon: "sf:house" },
    { href: "/files", title: "Files", icon: "sf:folder", badge: 2 },
    { href: "/items/3", title: "Third", role: "search" },
  ]}
/>

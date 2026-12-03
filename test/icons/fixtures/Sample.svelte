<script lang="ts">
  import type { IconName } from "../../../src/icons/types.ts";
  const { dynamic, on }: { dynamic: IconName; on: boolean } = $props();
</script>

<sn-icon name="favorite"></sn-icon>
<sn-icon name="sf:heart.fill" android="lucide:heart" web="lucide:heart"
></sn-icon>
<sn-icon name={dynamic}></sn-icon>
<sn-icon name="app:logo" ios="sf:heart.fill"></sn-icon>
<sn-icon name={on ? "sf:star.fill" : "material-symbols:star"}></sn-icon>
<sn-label title="Inbox" icon="material-symbols:inbox" />

<script lang="ts">
  import type { IconName } from "../../../src/icons/types.ts";
  const { dynamic }: { dynamic: IconName } = $props();
</script>

<sn-icon name="favorite"></sn-icon>
<sn-icon name="sf:heart.fill" android="lucide:heart" web="lucide:heart"
></sn-icon>
<sn-icon name={dynamic}></sn-icon>
<sn-icon name="app:logo" ios="sf:heart.fill"></sn-icon>

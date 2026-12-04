<script lang="ts">
  import type { IconName } from "@sveltenative/core/icons";

  const hostile = '<img src="x" onerror="alert(1)">';

  function isFromData(name: string): name is IconName {
    return name !== "";
  }
</script>

{#if isFromData(hostile)}
  <sn-icon name={hostile} testid="unknown" />
{/if}

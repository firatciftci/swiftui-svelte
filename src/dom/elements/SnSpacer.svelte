<script lang="ts">
  import type { NativeElements } from "../../elements.ts";

  const { minlength, testid }: NativeElements["spacer"] = $props();
</script>

<span
  class="sn-spacer"
  data-testid={testid}
  style:min-inline-size={minlength == null
    ? undefined
    : `${String(minlength)}px`}
></span>

<style>
  .sn-spacer {
    flex: 1;
  }
</style>

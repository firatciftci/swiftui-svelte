<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";
  import { state as shared } from "./state.svelte.ts";

  let isRingShown = $state(true);

  $effect(() => {
    const isShown = shared.show;
    withAnimation(() => (isRingShown = isShown), "snappy");
  });
</script>

{#if shared.show}
  <p>shown</p>
{:else}
  <progress />
{/if}
<circle opacity={isRingShown ? 1 : 0} />

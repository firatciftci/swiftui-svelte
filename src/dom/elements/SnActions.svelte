<script lang="ts">
  import Passthrough from "./Passthrough.svelte";

  let {
    element = $bindable(),
    sn_tag,
  }: { element?: HTMLElement; sn_tag?: string } = $props();
</script>

<Passthrough bind:element {sn_tag} />

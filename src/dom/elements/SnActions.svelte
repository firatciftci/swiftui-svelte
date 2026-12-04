<script lang="ts">
  import Passthrough from "./Passthrough.svelte";

  const { sn_tag }: { sn_tag?: string } = $props();
</script>

<Passthrough {sn_tag} />

<script lang="ts">
  import type { Snippet } from "svelte";
  import Passthrough from "./Passthrough.svelte";

  const { children: _, ...attachments }: { children?: Snippet } = $props();
</script>

<Passthrough name="sn-actions" {...attachments} />

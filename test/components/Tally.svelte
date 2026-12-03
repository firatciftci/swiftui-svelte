<script lang="ts">
  import { tally } from "./shared.svelte.ts";
</script>

<button onclick={() => tally.count++}>Tally {tally.count}</button>

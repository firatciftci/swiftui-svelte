<script lang="ts">
  import { Router } from "@sveltenative/core/kit";
</script>

<Router hosts={["example.com"]} />
<div class="flex flex-col items-center gap-0.5 w-fit">
  <a href="/items/2">Item two</a>
  <a href="https://example.com/items/3">Item three</a>
  <a href="https://svelte.dev/docs">Svelte docs</a>
  <a href="/items/1" data-sveltekit-replacestate>Item one</a>
  <p>Read about <a href="items/3">the third item</a> here.</p>
</div>

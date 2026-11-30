<script lang="ts">
  import { Link, Router } from "@sveltenative/swiftui/kit";
</script>

<Router hosts={["example.com"]} />
<vstack>
  <Link href="/items/2">Item two</Link>
  <Link href="https://example.com/items/3">Item three</Link>
  <Link href="https://svelte.dev/docs">Svelte docs</Link>
  <Link href="/items/1" preload="viewport">Item one</Link>
</vstack>

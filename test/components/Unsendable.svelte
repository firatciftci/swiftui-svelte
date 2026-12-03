<script lang="ts">
  import { child, unsendable } from "./sendable.svelte.ts";
</script>

<vstack testid="holder" {...unsendable.attributes}>
  <p testid="label">{unsendable.label}</p>
  {#if unsendable.show}
    <p testid="child" {@attach child}>child</p>
  {/if}
</vstack>

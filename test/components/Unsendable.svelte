<script lang="ts">
  import { child, unsendable } from "./sendable.svelte.ts";
</script>

<vstack testid="holder" {...unsendable.attributes}>
  <txt testid="label">{unsendable.label}</txt>
  {#if unsendable.show}
    <txt testid="child" {@attach child}>child</txt>
  {/if}
</vstack>

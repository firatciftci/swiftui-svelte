<script lang="ts">
  import { handles, unsendable } from "./sendable.svelte.ts";
</script>

<vstack testid="holder" {...unsendable.attributes}>
  <p testid="label">{unsendable.label}</p>
  {#if unsendable.show}
    <p testid="child" bind:this={handles.child}>child</p>
  {/if}
</vstack>

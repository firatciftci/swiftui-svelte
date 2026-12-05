<script lang="ts">
  import { attached, bound, view } from "./bind-this-state.svelte.ts";
</script>

{#if view.show}
  <div testid="div" bind:this={bound.div}>hello</div>
  <i
    testid="functional"
    bind:this={() => bound.functional, (node) => (bound.functional = node)}
    >functional</i
  >
{/if}

{#each view.items as item, index (item)}
  <span testid={`item-${item}`} bind:this={bound.refs[index]}>{item}</span>
{/each}

<svelte:element this={view.tag} testid="dynamic" bind:this={bound.dynamic}
  >dynamic</svelte:element
>

<button
  testid="button"
  bind:this={bound.button}
  {@attach (node: unknown) => {
    attached.button = node;
  }}
  onclick={(event) => (view.clicked = event.currentTarget)}>Tap</button
>

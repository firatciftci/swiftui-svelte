<script lang="ts">
  import Hover from "./Hover.svelte";
  import HoverPlain from "./HoverPlain.svelte";
  import Pass from "./Pass.svelte";
  import Props from "./Props.svelte";
  import { rows } from "./rows.svelte.ts";

  const { shape }: { shape: string } = $props();
</script>

{#snippet row(label: string)}<p>{label}</p>{/snippet}

<div class="overflow-y-auto" lazy>
  {#if shape === "each-empty"}
    {#each rows.items as item (item.id)}{/each}
  {:else if shape === "p-static"}
    {#each rows.items as item (item.id)}<p>Row</p>{/each}
  {:else if shape === "p"}
    {#each rows.items as item (item.id)}<p>{item.label}</p>{/each}
  {:else if shape === "column-p"}
    {#each rows.items as item (item.id)}<div
        class="flex flex-col items-center gap-0.5 w-fit"
      >
        <p>{item.label}</p>
      </div>{/each}
  {:else if shape === "attrs"}
    {#each rows.items as item (item.id)}
      <div
        maxwidth="infinity"
        framealignment="leading"
        padding={{ vertical: 2 }}
      >
        <p linespacing={3} alignment="leading" lang="">{item.label}</p>
      </div>
    {/each}
  {:else if shape === "class"}
    {#each rows.items as item (item.id)}
      <div
        class="flex flex-col items-center gap-0.5 w-fit border-t border-neutral-200 px-3 py-1.5 dark:border-neutral-600"
      >
        <p>{item.label}</p>
      </div>
    {/each}
  {:else if shape === "snippet"}
    {#each rows.items as item (item.id)}{@render row(item.label)}{/each}
  {:else if shape === "pass"}
    {#each rows.items as item (item.id)}<Pass><p>{item.label}</p></Pass>{/each}
  {:else if shape === "props"}
    {#each rows.items as item (item.id)}<Props><p>{item.label}</p></Props
      >{/each}
  {:else if shape === "hover-plain"}
    {#each rows.items as item (item.id)}<HoverPlain
        ><p>{item.label}</p></HoverPlain
      >{/each}
  {:else if shape === "hover"}
    {#each rows.items as item (item.id)}<Hover><p>{item.label}</p></Hover
      >{/each}
  {:else if shape === "button"}
    {#each rows.items as item (item.id)}
      <button variant="plain" onclick={() => void item.id}
        ><p>{item.label}</p></button
      >
    {/each}
  {/if}
</div>

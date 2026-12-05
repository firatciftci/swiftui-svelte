<script lang="ts">
  import type { Position } from "./types.ts";
  import { toastStore } from "./state.svelte.ts";
  import ToastItem from "./ToastItem.svelte";

  const {
    id,
    theme = "system",
    position = "bottom-center",
    expand = false,
    duration = 4000,
    gap = 14,
    visibleToasts = 3,
    closeButton = false,
    richColors = false,
  }: {
    id?: string;
    theme?: "light" | "dark" | "system";
    position?: Position;
    expand?: boolean;
    duration?: number;
    gap?: number;
    visibleToasts?: number;
    closeButton?: boolean;
    richColors?: boolean;
  } = $props();

  const visible = $derived(
    toastStore.toasts.filter(
      (toast) => !toast.dismiss && toast.toasterId === id,
    ),
  );
  let isExpanded = $state(false);
  const isStacked = $derived(!expand && !isExpanded && visible.length > 1);
  const flow = $derived(
    position.startsWith("top") ? visible : [...visible].reverse(),
  );
  const stack = $derived(visible.slice(0, visibleToasts).reverse());
  const isTop = $derived(position.startsWith("top"));
  const isLeft = $derived(position.endsWith("left"));
  const isRight = $derived(position.endsWith("right"));
  const scheme = $derived(theme === "system" ? undefined : theme);
</script>

{#if visible.length > 0}
  <div
    style="position:absolute;inset:0;display:flex;flex-direction:column;padding:8px"
    colorscheme={scheme}
  >
    {#if !isTop}
      <div style="flex:1 1 0%"></div>
    {/if}
    <div style="display:flex">
      {#if !isLeft}
        <div style="flex:1 1 0%"></div>
      {/if}
      {#if isStacked}
        <div
          style="display:grid;place-items:center"
          onclick={() => (isExpanded = true)}
        >
          {#each stack as toast (toast.id)}
            <ToastItem
              {toast}
              {position}
              {duration}
              {closeButton}
              {richColors}
              stackDepth={visible.indexOf(toast)}
            />
          {/each}
        </div>
      {:else}
        <div
          style="display:flex;flex-direction:column;align-items:center"
          onclick={() => (isExpanded = false)}
        >
          {#each flow as toast, index (toast.id)}
            <ToastItem
              {toast}
              {position}
              {duration}
              {closeButton}
              {richColors}
              gap={index === 0 ? 0 : gap}
            />
          {/each}
        </div>
      {/if}
      {#if !isRight}
        <div style="flex:1 1 0%"></div>
      {/if}
    </div>
    {#if isTop}
      <div style="flex:1 1 0%"></div>
    {/if}
  </div>
{/if}

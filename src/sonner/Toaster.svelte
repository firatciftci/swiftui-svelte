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
  {#if isStacked}
    <div
      class="absolute inset-0 grid place-items-center p-2 {isTop
        ? 'content-start'
        : 'content-end'} {isLeft
        ? 'justify-start'
        : isRight
          ? 'justify-end'
          : 'justify-center'}"
      colorscheme={scheme}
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
      class="absolute inset-0 flex flex-col p-2 {isTop
        ? 'justify-start'
        : 'justify-end'} {isLeft
        ? 'items-start'
        : isRight
          ? 'items-end'
          : 'items-center'}"
      colorscheme={scheme}
      onclick={() => (isExpanded = false)}
    >
      <vstack spacing={gap}>
        {#each flow as toast (toast.id)}
          <ToastItem {toast} {position} {duration} {closeButton} {richColors} />
        {/each}
      </vstack>
    </div>
  {/if}
{/if}

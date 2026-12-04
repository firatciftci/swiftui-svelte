<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { setTabs, TabsModel } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers from "../modifiers.ts";
  import SnIcon from "./SnIcon.svelte";

  let {
    selection = $bindable(),
    onselectionchange,
    variant = "automatic",
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-tabs"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLDivElement | undefined = $state();

  let chosen: string | number | undefined = $state();
  let bar: HTMLDivElement | undefined = $state();

  const model = new TabsModel({
    selected: () => selection ?? chosen,
    select: (value) => {
      if (value === model.current) return;
      chosen = value;
      selection = value;
      emit(element, onselectionchange, "selectionchange", value);
    },
  });
  setTabs(model);

  function focusTab(index: number): void {
    const count = model.tabs.length;
    const tab = model.tabs[(index + count) % count];
    if (tab == null) return;
    model.select(tab.value);
    bar?.querySelector<HTMLElement>(`[data-tab="${tab.id}"]`)?.focus();
  }

  function onkeydown(event: KeyboardEvent): void {
    const index = model.tabs.findIndex((tab) => tab.value === model.current);
    const isRTL = bar != null && getComputedStyle(bar).direction === "rtl";
    switch (event.key) {
      case isRTL ? "ArrowLeft" : "ArrowRight":
      case "ArrowDown": {
        focusTab(index + 1);
        break;
      }
      case isRTL ? "ArrowRight" : "ArrowLeft":
      case "ArrowUp": {
        focusTab(index - 1);
        break;
      }
      case "Home": {
        focusTab(0);
        break;
      }
      case "End": {
        focusTab(model.tabs.length - 1);
        break;
      }
      default: {
        return;
      }
    }
    event.preventDefault();
  }
</script>

<div
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-tabs", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-variant={variant}
  data-testid={testid}
>
  <div class="sn-tab-panels">
    {@render children?.()}
  </div>
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div class="sn-tab-bar" role="tablist" bind:this={bar} {onkeydown}>
    {#each model.tabs as tab (tab.id)}
      {const isSelected = $derived(tab.value === model.current)}
      <button
        type="button"
        role="tab"
        id="{tab.id}-tab"
        data-tab={tab.id}
        aria-controls="{tab.id}-panel"
        aria-selected={isSelected}
        tabindex={isSelected ? 0 : -1}
        onclick={() => model.select(tab.value)}
      >
        {#if tab.icon != null}<SnIcon name={tab.icon} />{/if}
        <span class="sn-tab-title">{tab.title}</span>
        {#if tab.badge != null && tab.badge !== "" && tab.badge !== 0}
          <span class="sn-badge">{tab.badge}</span>
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .sn-tabs {
    display: grid;
    grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
    block-size: 100%;
    min-block-size: 0;
  }

  .sn-tab-panels {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    min-block-size: 0;
  }

  .sn-tab-bar {
    display: flex;
    justify-content: space-around;
    padding: 0.25rem 0.5rem calc(0.25rem + env(safe-area-inset-bottom));
    background: var(--sn-bar);
    border-block-start: 0.5px solid var(--sn-separator);
  }

  .sn-tab-bar button {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 0.125rem;
    max-inline-size: 8rem;
    padding: 0.5rem 0.25rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--sn-secondary-label);
  }

  .sn-tab-bar button > :global(.sn-icon) {
    font-size: 1.5rem;
  }

  .sn-tab-bar button[aria-selected="true"] {
    color: var(--sn-tint);
  }

  .sn-badge {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: calc(50% + 0.5rem);
    min-inline-size: 1.125rem;
    padding: 0 0.3125rem;
    box-sizing: border-box;
    border-radius: 999px;
    background: var(--sn-destructive);
    color: white;
    font-size: 0.75rem;
    line-height: 1.125rem;
    text-align: center;
  }

  @media (min-width: 48rem) {
    .sn-tabs[data-variant="sidebarAdaptable"] {
      grid-template: minmax(0, 1fr) / 15rem minmax(0, 1fr);
    }

    .sn-tabs[data-variant="sidebarAdaptable"] > .sn-tab-panels {
      grid-column: 2;
      grid-row: 1;
    }

    .sn-tabs[data-variant="sidebarAdaptable"] > .sn-tab-bar {
      grid-column: 1;
      grid-row: 1;
      flex-direction: column;
      justify-content: flex-start;
      gap: 0.125rem;
      padding: 1rem 0.75rem;
      border-block-start: 0;
      border-inline-end: 0.5px solid var(--sn-separator);
    }

    .sn-tabs[data-variant="sidebarAdaptable"] > .sn-tab-bar button {
      flex: none;
      flex-direction: row;
      gap: 0.75rem;
      max-inline-size: none;
      padding: 0.5rem 0.75rem;
      border-radius: var(--sn-radius);
      font-size: 1.0625rem;
      color: var(--sn-label);
    }

    .sn-tabs[data-variant="sidebarAdaptable"]
      > .sn-tab-bar
      button
      > :global(.sn-icon) {
      font-size: 1.25rem;
      color: var(--sn-tint);
    }

    .sn-tabs[data-variant="sidebarAdaptable"]
      > .sn-tab-bar
      button[aria-selected="true"] {
      background: var(--sn-fill);
      color: var(--sn-tint);
    }

    .sn-tabs[data-variant="sidebarAdaptable"] .sn-badge {
      position: static;
      margin-inline-start: auto;
    }
  }
</style>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy, untrack } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import type { ScreenHandle } from "../context.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import {
    columnStyle,
    EditMode,
    InspectorHost,
    pathOf,
    setEditMode,
    setInspectorHost,
    setScreen,
    SplitModel,
    stackOf,
  } from "../context.svelte.ts";
  import modifiers from "../modifiers.ts";
  import { slide } from "../motion.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";

  const {
    title = "",
    subtitle,
    titledisplaymode = "automatic",
    backbuttonhidden = false,
    navbarvisibility,
    columnwidth,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    sn_column,
    ...rest
  }: NativeElements["sn-screen"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
    sn_column?: number;
  } = $props();

  const id = $props.id();
  setEditMode(new EditMode());
  const inspectors = new InspectorHost();
  setInspectorHost(inspectors);
  const stack = stackOf();
  const split = stack instanceof SplitModel ? stack : null;
  let heading: HTMLHeadingElement | undefined = $state();

  const handle: ScreenHandle = {
    get title() {
      return title;
    },
    get column() {
      return sn_column;
    },
    focus: () => heading?.focus({ preventScroll: true }),
  };
  if (stack != null) onDestroy(stack.add(handle));

  const depth = $derived(stack?.depthOf(handle) ?? 0);
  const isTop = $derived(stack == null || split != null || depth === stack.top);
  const below = $derived(depth === 0 ? (stack?.below() ?? null) : null);
  const previous = $derived(
    depth > 0 ? (stack?.at(depth - 1)?.title ?? "") : (below?.title ?? ""),
  );
  const backURL = $derived(depth > 0 ? stack?.urlAt(depth - 1) : undefined);
  const hasBack = $derived((depth > 0 || below != null) && !backbuttonhidden);
  const isColumnBack = $derived(split != null || below != null);
  const isInline = $derived(titledisplaymode === "inline");
  const isBarHidden = $derived(
    navbarvisibility === "hidden" || navbarvisibility === false,
  );

  setScreen({
    get hasBack() {
      return hasBack;
    },
    get isColumnBack() {
      return isColumnBack;
    },
    isColumn: split != null,
    get depth() {
      return depth;
    },
    get isTop() {
      return isTop;
    },
  });

  function dismissAll(event: CustomEvent): void {
    if (!(event.currentTarget instanceof Element)) return;
    for (const dialog of [
      ...event.currentTarget.querySelectorAll<HTMLDialogElement>(
        "dialog[open]",
      ),
    ].toReversed())
      dialog.close();
  }

  function goBack(): void {
    if (depth > 0) stack?.back(depth - 1);
    else below?.back();
  }

  function back(event: MouseEvent): void {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    goBack();
  }
</script>

{#snippet backLabel()}
  <Glyph name="back" />
  <span class="sn-back-title">
    <span class="sn-visually-hidden">{strings.backTo}</span>{previous === ""
      ? strings.back
      : previous}
  </span>
{/snippet}

{#snippet titled()}
  <h1 bind:this={heading} id="{id}-title" tabindex="-1">{title}</h1>
  {#if subtitle != null && subtitle !== ""}<p>{subtitle}</p>{/if}
{/snippet}

<section
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-screen", className]}
  style={split == null ? style : columnStyle(columnwidth, style)}
  {...modifiers.disabled(disabled)}
  aria-labelledby="{id}-title"
  data-testid={testid}
  role={split?.landmark(depth)}
  inert={!isTop}
  data-covered={isTop ? undefined : ""}
  {@attach (node) => untrack(() => stack?.place(handle, node))}
  in:slide={split == null}
  out:slide={split == null}
  onoutrostart={dismissAll}
>
  <div class="sn-screen-main">
    <header class="sn-bar" hidden={isBarHidden}>
      {#if hasBack}
        {#if backURL != null}
          <a
            class="sn-back"
            href={pathOf(backURL)}
            data-column-back={isColumnBack ? "" : undefined}
            onclick={back}>{@render backLabel()}</a
          >
        {:else}
          <button
            type="button"
            class="sn-back"
            data-column-back={isColumnBack ? "" : undefined}
            onclick={goBack}>{@render backLabel()}</button
          >
        {/if}
      {/if}
      {#if isInline}
        <div class="sn-inline-title">{@render titled()}</div>
      {/if}
    </header>
    <div class="sn-scroll">
      {#if !isInline && title !== ""}
        <div class="sn-large-title">{@render titled()}</div>
      {/if}
      {@render children?.()}
    </div>
  </div>
  {#if inspectors.current?.isColumn === true}
    {@render inspectors.current.column()}
  {/if}
</section>

<style>
  .sn-screen {
    --sn-bar-height: 2.75rem;
    position: relative;
    grid-area: 1 / 1;
    display: flex;
    min-block-size: 0;
    block-size: 100%;
    background: var(--sn-grouped);
    visibility: visible;
  }

  .sn-screen-main {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
    min-block-size: 0;
  }

  .sn-screen[data-covered] {
    visibility: hidden;
    transition: visibility 0s 0.35s;
  }

  .sn-bar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    block-size: var(--sn-bar-height);
    padding: 0 1rem;
    padding-inline-start: calc(1rem + var(--sn-bar-inset, 0rem));
    box-sizing: border-box;
    background: var(--sn-bar);
  }

  .sn-bar[hidden] {
    display: none;
  }

  .sn-back {
    display: inline-flex;
    align-items: center;
    gap: 0.125rem;
    margin-inline-start: -0.5rem;
    max-inline-size: 40%;
    color: var(--sn-tint);
  }

  .sn-back-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sn-inline-title {
    flex: 1;
    text-align: center;
    min-inline-size: 0;
  }

  .sn-inline-title h1 {
    margin: 0;
    font-size: 1.0625rem;
    font-weight: 600;
  }

  .sn-inline-title p,
  .sn-large-title p {
    margin: 0;
    color: var(--sn-secondary-label);
    font-size: 0.8125rem;
  }

  .sn-scroll {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-block-end: 1.5rem;
  }

  .sn-scroll > :global(*) {
    flex-shrink: 0;
  }

  .sn-large-title {
    order: -2;
    padding: 0.25rem 1rem 0.5rem;
  }

  .sn-large-title h1 {
    margin: 0;
    font-size: 2.125rem;
    font-weight: 700;
    line-height: 1.2;
  }

  h1:focus {
    outline: none;
  }

  .sn-screen:has(:global(.sn-toolbar[data-placement="bottom"])) .sn-scroll {
    padding-block-end: 3.5rem;
  }
</style>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ScreenHandle } from "../context.svelte.ts";
  import { getStack, hasStack, setScreen } from "../context.svelte.ts";
  import { slide } from "../motion.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";

  const {
    title = "",
    subtitle,
    titledisplaymode = "automatic",
    backbuttonhidden = false,
    navbarvisibility,
    class: className,
    style,
    children,
  }: NativeElements["sn-screen"] & { children?: Snippet } = $props();

  const id = $props.id();
  const stack = hasStack() ? getStack() : null;
  let heading: HTMLHeadingElement | undefined = $state();

  const handle: ScreenHandle = {
    get title() {
      return title;
    },
    focus: () => heading?.focus({ preventScroll: true }),
  };
  if (stack != null) onDestroy(stack.add(handle));

  const depth = $derived(stack?.depthOf(handle) ?? 0);
  const isTop = $derived(stack == null || depth === stack.depth);
  const previous = $derived(
    depth > 0 ? (stack?.screens[depth - 1]?.title ?? "") : "",
  );
  const backURL = $derived(depth > 0 ? stack?.urlAt(depth - 1) : undefined);
  const hasBack = $derived(depth > 0 && !backbuttonhidden);
  const isInline = $derived(titledisplaymode === "inline");
  const isBarHidden = $derived(
    navbarvisibility === "hidden" || navbarvisibility === false,
  );

  setScreen({
    get hasBack() {
      return hasBack;
    },
  });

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
    stack?.back(depth - 1);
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

<section
  class={["sn-screen", className]}
  {style}
  aria-labelledby="{id}-title"
  inert={!isTop}
  data-covered={isTop ? undefined : ""}
  data-back={hasBack ? "" : undefined}
  in:slide
  out:slide
>
  <header class="sn-bar" hidden={isBarHidden}>
    {#if hasBack}
      {#if backURL != null}
        <a
          class="sn-back"
          href={backURL.pathname + backURL.search + backURL.hash}
          onclick={back}>{@render backLabel()}</a
        >
      {:else}
        <button
          type="button"
          class="sn-back"
          onclick={() => stack?.back(depth - 1)}>{@render backLabel()}</button
        >
      {/if}
    {/if}
    {#if isInline}
      <div class="sn-inline-title">
        <h1 bind:this={heading} id="{id}-title" tabindex="-1">{title}</h1>
        {#if subtitle != null && subtitle !== ""}<p>{subtitle}</p>{/if}
      </div>
    {/if}
  </header>
  <div class="sn-scroll">
    {#if !isInline && title !== ""}
      <div class="sn-large-title">
        <h1 bind:this={heading} id="{id}-title" tabindex="-1">{title}</h1>
        {#if subtitle != null && subtitle !== ""}<p>{subtitle}</p>{/if}
      </div>
    {/if}
    {@render children?.()}
  </div>
</section>

<style>
  .sn-screen {
    --sn-bar-height: 2.75rem;
    position: relative;
    grid-area: 1 / 1;
    display: flex;
    flex-direction: column;
    min-block-size: 0;
    block-size: 100%;
    background: var(--sn-grouped);
    visibility: visible;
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

  :global(.sn-visually-hidden) {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
</style>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy, tick } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { presenterOf, setStack, SplitModel } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import { reconcile, register } from "../history.ts";
  import modifiers from "../modifiers.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";

  type Visibility = NonNullable<NativeElements["sn-split"]["visibility"]>;
  type Column = NonNullable<NativeElements["sn-split"]["compactcolumn"]>;

  let {
    visibility = $bindable(),
    onvisibilitychange,
    compactcolumn = $bindable(),
    oncompactcolumnchange,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    sn_columns,
    sn_attachments,
    ...rest
  }: NativeElements["sn-split"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
    sn_columns?: number;
    sn_attachments?: Snippet;
  } = $props();

  let element: HTMLDivElement | undefined = $state();

  const id = $props.id();
  const narrow = new MediaQuery("width < 48rem", false);

  const shown = $derived.by((): Visibility => {
    switch (visibility) {
      case "all":
      case "doubleColumn":
      case "detailOnly": {
        return visibility;
      }
      default: {
        return "automatic";
      }
    }
  });

  const model: SplitModel = new SplitModel({
    back: (depth) => show(depth),
    push: (_value, from) => {
      if (from >= 0) show(Math.min(from + 1, count() - 1));
    },
    urlAt: () => undefined,
    top: position,
    landmark: (depth) => {
      if (depth < 0 || count() < 2) return undefined;
      if (depth === 0) return "navigation";
      return depth === count() - 1 ? "main" : undefined;
    },
    presenter: presenterOf(),
  });
  setStack(model);

  function count(): number {
    return model.columns?.length ?? sn_columns ?? model.screens.length;
  }

  function position(): number {
    switch (compactcolumn) {
      case "detail": {
        return Math.max(count() - 1, 0);
      }
      case "content": {
        return count() >= 3 ? 1 : 0;
      }
      default: {
        return 0;
      }
    }
  }

  function columnAt(index: number): Column {
    if (index <= 0 || count() < 2) return "sidebar";
    if (count() >= 3 && index === 1) return "content";
    return "detail";
  }

  const isSidebarShown = $derived(
    shown === "all" ||
      shown === "automatic" ||
      (shown === "doubleColumn" && count() < 3),
  );

  function show(index: number): void {
    const next = columnAt(index);
    if (next === columnAt(position())) return;
    compactcolumn = next;
    emit(element, oncompactcolumnchange, "compactcolumnchange", next);
  }

  function toggle(): void {
    const next: Visibility = isSidebarShown
      ? count() >= 3
        ? "doubleColumn"
        : "detailOnly"
      : "all";
    visibility = next;
    emit(element, onvisibilitychange, "visibilitychange", next);
  }

  const depth = $derived(narrow.current ? position() : 0);

  if (typeof window !== "undefined") {
    const owner = `split:${id}`;
    onDestroy(
      register(owner, {
        depth: () => depth,
        pop: (target) => show(target),
        forward: (target) => show(target),
      }),
    );
    $effect(() => {
      if (depth >= 0 && model.columns != null) reconcile(owner);
    });
  }

  let focused: number | null = null;
  $effect(() => {
    const index = narrow.current ? position() : null;
    const previous = focused;
    focused = index;
    if (index == null || previous == null || previous === index) return;
    const active = document.activeElement;
    const isInside =
      active == null ||
      active === document.body ||
      (element?.contains(active) ?? false);
    if (!isInside) return;
    void tick().then(() => model.at(index)?.focus());
  });
</script>

<div
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-split", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
  data-visibility={shown}
  data-compact={compactcolumn === "content" || compactcolumn === "detail"
    ? compactcolumn
    : "sidebar"}
>
  <button
    type="button"
    class="sn-sidebar-toggle"
    aria-label={isSidebarShown ? strings.hideSidebar : strings.showSidebar}
    onclick={toggle}><Glyph name="sidebar" /></button
  >
  <div class="sn-columns" {@attach (node) => model.observe(node)}>
    {@render children?.()}
  </div>
  {@render sn_attachments?.()}
</div>

<style>
  .sn-split {
    position: relative;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    flex: 1;
    block-size: 100%;
    min-block-size: 0;
    overflow: hidden;
    background: var(--sn-grouped);
  }

  .sn-columns {
    display: grid;
    grid-template: minmax(0, 1fr) / auto auto minmax(0, 1fr);
    min-block-size: 0;
  }

  .sn-split .sn-columns > :global(*) {
    grid-row: 1;
    grid-column: 1 / -1;
    min-inline-size: 0;
    block-size: 100%;
  }

  .sn-sidebar-toggle {
    position: absolute;
    z-index: 2;
    inset-block-start: 0;
    inset-inline-start: 0.5rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    color: var(--sn-tint);
  }

  .sn-split:not(:has(> .sn-columns > :global(:nth-child(2))))
    > .sn-sidebar-toggle {
    display: none;
  }

  @media (width >= 48rem) {
    .sn-split .sn-columns > :global(:last-child) {
      grid-column: 3;
    }

    .sn-split .sn-columns > :global(:first-child:not(:last-child)) {
      grid-column: 1;
    }

    .sn-split .sn-columns > :global(:nth-child(2):not(:last-child)) {
      grid-column: 2;
    }

    .sn-split .sn-columns > :global(:not(:last-child)) {
      inline-size: var(--sn-column-width, 20rem);
      min-inline-size: var(--sn-column-min, 0);
      max-inline-size: var(--sn-column-max, none);
      border-inline-end: 0.5px solid var(--sn-separator);
    }

    .sn-split:has(> .sn-columns > :global(:nth-child(2)))
      .sn-columns
      > :global(:first-child),
    .sn-split[data-visibility="doubleColumn"]:has(
        > .sn-columns > :global(:nth-child(3))
      )
      .sn-columns
      > :global(:nth-child(2)),
    .sn-split[data-visibility="detailOnly"]:has(
        > .sn-columns > :global(:nth-child(2))
      )
      .sn-columns
      > :global(:last-child) {
      --sn-bar-inset: 2.5rem;
    }

    .sn-split[data-visibility="detailOnly"]
      .sn-columns
      > :global(:not(:last-child)),
    .sn-split[data-visibility="doubleColumn"]:has(
        > .sn-columns > :global(:nth-child(3))
      )
      .sn-columns
      > :global(:first-child) {
      display: none;
    }

    .sn-split .sn-columns :global([data-column-back]) {
      display: none;
    }

    .sn-split
      .sn-columns
      :global(.sn-toolbar[data-placement="leading"][data-after-back="column"]) {
      inset-inline-start: calc(1rem + var(--sn-bar-inset, 0rem));
    }
  }

  @media (width < 48rem) {
    .sn-sidebar-toggle {
      display: none;
    }

    .sn-split[data-compact="sidebar"] .sn-columns > :global(:not(:first-child)),
    .sn-split[data-compact="detail"] .sn-columns > :global(:not(:last-child)),
    .sn-split[data-compact="content"]:has(
        > .sn-columns > :global(:nth-child(3))
      )
      .sn-columns
      > :global(:not(:nth-child(2))),
    .sn-split[data-compact="content"]:not(
        :has(> .sn-columns > :global(:nth-child(3)))
      )
      .sn-columns
      > :global(:not(:first-child)) {
      display: none;
    }
  }
</style>

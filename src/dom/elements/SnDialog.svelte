<script lang="ts" module>
  const shown: Array<HTMLDialogElement> = [];
  const sizings = new Set(["automatic", "page", "form", "fitted"]);
  const edges = new Set(["top", "bottom", "leading", "trailing"]);
  const ignored = new Set(["navigationtransition", "contentinteraction"]);
  const activatable =
    "a[href], area[href], button, input, label, select, summary, textarea";
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import { onMount, untrack } from "svelte";
  import { on } from "svelte/events";
  import { MediaQuery } from "svelte/reactivity";
  import type { NativeElements } from "../../elements.ts";
  import type { Detent } from "../modifiers.ts";
  import behaviors from "../behaviors.svelte.ts";
  import {
    getScreen,
    hasScreen,
    presenterOf,
    setPresenter,
  } from "../context.svelte.ts";
  import modifiers, { isSet } from "../modifiers.ts";
  import { strings } from "../strings.ts";

  let {
    open = $bindable(false),
    presentation,
    role,
    confirmdismiss,
    sizing,
    arrowedge,
    adaptation,
    detents,
    dragindicator,
    closedby,
    backgroundinteraction,
    cornerradius,
    presentationbackground,
    testid,
    class: className,
    style,
    disabled,
    children,
    ...rest
  }: NativeElements["dialog"] & { children?: Snippet } = $props();

  const id = $props.id();
  const anchorName = `--sn-anchor-${id}`;
  const narrow = new MediaQuery("width < 48rem", false);
  const parent = presenterOf();
  const screen = hasScreen() ? getScreen() : null;

  let element: HTMLDialogElement | undefined = $state();
  let isMounted = $state(false);
  let isShown = $state(false);
  let chosen: Detent | null = $state(null);
  let dragged: number | null = $state(null);
  let fallback: string | null = $state(null);
  let name: string | null = $state(null);
  let wasDragged = false;
  let isPressedOutside = false;
  let opener: HTMLElement | null = null;

  setPresenter({
    get isOpen() {
      return isShown && (parent?.isOpen ?? true);
    },
  });

  const attributes = $derived(
    Object.fromEntries(
      Object.entries(rest).filter(([name]) => !ignored.has(name)),
    ),
  );

  const kind = $derived.by(() => {
    if (role === "alertdialog")
      return presentation === "sheet" ? "actions" : "alert";
    if (presentation === "full-screen") return "full-screen";
    if (presentation !== "popover") return "sheet";
    if (!narrow.current) return "popover";
    switch (adaptation) {
      case "none":
      case "popover": {
        return "popover";
      }
      case "fullScreenCover": {
        return "full-screen";
      }
      default: {
        return "sheet";
      }
    }
  });

  const anchor = $derived.by(() => {
    const parentElement = element?.parentElement ?? null;
    return parentElement?.classList.contains("sn-dialog-body") === true
      ? parentElement.parentElement
      : parentElement;
  });
  const isAnchored = $derived(
    kind === "popover" ||
      (kind === "actions" &&
        !narrow.current &&
        anchor != null &&
        anchor.localName !== "dialog"),
  );
  const isClosable = $derived(closedby !== "none");
  const isLightDismissed = $derived(
    kind === "sheet" || kind === "popover" || kind === "actions",
  );
  const sheetDetents = $derived(modifiers.detents(detents));
  const hasGrabber = $derived(
    kind === "sheet" &&
      narrow.current &&
      (dragindicator === "visible" ||
        dragindicator === true ||
        ((dragindicator == null || dragindicator === "automatic") &&
          sheetDetents.length > 1)),
  );
  const isModal = $derived(kind !== "sheet" || !interactsBehind());

  const sheetHeight = $derived.by(() => {
    if (dragged != null) return `${String(Math.round(dragged))}px`;
    if (chosen != null) return chosen.css;
    const [only] = sheetDetents;
    return sheetDetents.length === 1 && only != null
      ? only.css
      : `min(${sheetDetents.map((item) => item.css).join(", ")})`;
  });

  const presentationStyle = $derived(
    [
      `--sn-sheet-height: ${sheetHeight}`,
      ...declared("--sn-presentation-radius", modifiers.points(cornerradius)),
      ...(isAnchored ? [`position-anchor: ${anchorName}`] : []),
      ...(fallback == null ? [] : [fallback]),
      modifiers.presentationBackground(presentationbackground),
      style,
    ]
      .filter((part) => part != null && part !== "")
      .join("; "),
  );

  function declared(property: string, value: string | null): Array<string> {
    return value == null ? [] : [`${property}: ${value}`];
  }

  function viewport(): number {
    return window.innerHeight;
  }

  function ordered(): Array<Detent> {
    const height = viewport();
    return sheetDetents.toSorted(
      (left, right) => left.pixels(height) - right.pixels(height),
    );
  }

  function interactsBehind(): boolean {
    const value: unknown = backgroundinteraction;
    if (value === true || value === "" || value === "enabled") return true;
    const limit = modifiers.detent(value);
    if (limit == null || typeof window === "undefined") return false;
    const smallest = ordered()[0];
    return (
      smallest != null &&
      limit.pixels(viewport()) >= smallest.pixels(viewport())
    );
  }

  function nameOf(dialog: HTMLDialogElement): string | null {
    const heading = dialog.querySelector(
      "h1, h2, h3, h4, h5, h6, [role='heading']",
    );
    if (heading != null) return heading.textContent.trim();
    const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT);
    while (walker.nextNode() != null) {
      const text = walker.currentNode.textContent?.trim() ?? "";
      if (text !== "") return text;
    }
    return null;
  }

  function closeNested(dialog: HTMLDialogElement): void {
    for (const inner of [...dialog.querySelectorAll("dialog")].toReversed())
      if (inner.open) inner.close();
  }

  function sync(isWanted: boolean, isModalWanted: boolean): void {
    const dialog = element;
    if (dialog == null) return;
    if (!isWanted) {
      if (!dialog.open) return;
      closeNested(dialog);
      dialog.close();
      return;
    }
    if (parent != null && !parent.isOpen) return;
    if (dialog.open) {
      if (dialog.matches(":modal") || !isModalWanted) return;
      dialog.removeAttribute("open");
    }
    chosen = null;
    if (isModalWanted) dialog.showModal();
    else dialog.show();
  }

  $effect(() => {
    const isWanted =
      open && isMounted && (parent?.isOpen ?? true) && (screen?.isTop ?? true);
    const isModalWanted = isModal;
    untrack(() => {
      sync(isWanted, isModalWanted);
    });
  });

  $effect(() => {
    const target = anchor;
    if (!isAnchored || !isShown || target == null) return;
    target.style.setProperty("anchor-name", anchorName);
    if (!CSS.supports("anchor-name", "--sn-anchor")) {
      const box = target.getBoundingClientRect();
      const top = `${String(Math.round(box.bottom + 8))}px`;
      fallback =
        box.left > window.innerWidth / 2
          ? `inset: ${top} ${String(Math.round(window.innerWidth - box.right))}px auto auto`
          : `inset: ${top} auto auto ${String(Math.round(box.left))}px`;
    }
    return () => {
      target.style.removeProperty("anchor-name");
      fallback = null;
    };
  });

  function dismiss(): void {
    const dialog = element;
    if (dialog == null || !dialog.open || !isClosable) return;
    const event = new Event("cancel", { cancelable: isSet(confirmdismiss) });
    dialog.dispatchEvent(event);
    if (event.defaultPrevented || !dialog.open) return;
    closeNested(dialog);
    dialog.close();
  }

  function onKeydown(event: KeyboardEvent): void {
    const dialog = element;
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      dialog == null ||
      !dialog.open
    )
      return;
    const owner =
      event.target instanceof Element ? event.target.closest("dialog") : null;
    if (owner == null ? shown.at(-1) !== dialog : owner !== dialog) return;
    if (dialog.querySelector(":popover-open") != null) return;
    event.preventDefault();
    dismiss();
  }

  function isOutside(dialog: HTMLDialogElement, event: MouseEvent): boolean {
    if (event.target !== dialog) return false;
    const box = dialog.getBoundingClientRect();
    return (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    );
  }

  function onPointerdown(event: PointerEvent): void {
    isPressedOutside = element != null && isOutside(element, event);
  }

  function onClick(event: MouseEvent): void {
    const dialog = element;
    if (dialog == null || event.detail === 0 || !isOutside(dialog, event))
      return;
    event.stopPropagation();
    const wasPressedOutside = isPressedOutside;
    isPressedOutside = false;
    if (wasPressedOutside && isLightDismissed && dialog.matches(":modal"))
      dismiss();
  }

  function onInside(event: MouseEvent): void {
    const dialog = element;
    const target = event.target;
    if (dialog == null || target === dialog || !(target instanceof Element))
      return;
    const control = target.closest(activatable);
    const isOwn = control != null && dialog.contains(control);
    if (isOwn && control.matches("[href]")) return;
    if (
      (control != null && !isOwn) ||
      (control instanceof HTMLButtonElement &&
        control.type === "button" &&
        !control.matches("[popovertarget], [commandfor]"))
    )
      event.preventDefault();
    event.stopPropagation();
  }

  function onFocusin(event: FocusEvent): void {
    const previous = event.relatedTarget;
    if (
      opener == null &&
      previous instanceof HTMLElement &&
      element?.contains(previous) === false
    )
      opener = previous;
  }

  function onAction(event: MouseEvent): void {
    const dialog = element;
    if (dialog == null || (kind !== "alert" && kind !== "actions")) return;
    const button =
      event.target instanceof Element ? event.target.closest("button") : null;
    if (
      button == null ||
      button.closest("dialog") !== dialog ||
      button.disabled ||
      button.getAttribute("aria-disabled") === "true"
    )
      return;
    setTimeout(() => {
      if (dialog.open) dialog.close();
    }, 0);
  }

  function track(dialog: HTMLDialogElement): void {
    const index = shown.indexOf(dialog);
    if (index !== -1) shown.splice(index, 1);
    if (dialog.open && dialog.matches(":modal")) shown.push(dialog);
  }

  onMount(() => {
    const dialog = element;
    isMounted = true;
    if (dialog == null) return;
    const observer = new MutationObserver(() => {
      track(dialog);
      isShown = dialog.open;
      if (dialog.open) name = nameOf(dialog);
      if (!dialog.open) {
        closeNested(dialog);
        dragged = null;
        opener = null;
      }
      if (open !== dialog.open) open = dialog.open;
    });
    observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    document.addEventListener("keydown", onKeydown);
    dialog.addEventListener("pointerdown", onPointerdown);
    dialog.addEventListener("click", onClick);
    dialog.addEventListener("click", onAction, true);
    dialog.addEventListener("focusin", onFocusin);
    const offInside = on(dialog, "click", onInside);
    return () => {
      observer.disconnect();
      offInside();
      const active = document.activeElement;
      if (
        dialog.open &&
        opener?.isConnected === true &&
        (active == null || active === document.body)
      )
        opener.focus();
      const index = shown.indexOf(dialog);
      if (index !== -1) shown.splice(index, 1);
      document.removeEventListener("keydown", onKeydown);
      dialog.removeEventListener("pointerdown", onPointerdown);
      dialog.removeEventListener("click", onClick);
      dialog.removeEventListener("click", onAction, true);
      dialog.removeEventListener("focusin", onFocusin);
    };
  });

  function cycle(): void {
    if (wasDragged) {
      wasDragged = false;
      return;
    }
    const heights = ordered();
    const index = chosen == null ? 0 : heights.indexOf(chosen);
    chosen = heights[(index + 1) % heights.length] ?? null;
  }

  function settle(height: number): void {
    const heights = ordered();
    const smallest = heights[0];
    if (smallest == null) return;
    if (height < smallest.pixels(viewport()) / 2) {
      dismiss();
      chosen = smallest;
      return;
    }
    let nearest = smallest;
    for (const candidate of heights) {
      if (
        Math.abs(candidate.pixels(viewport()) - height) <
        Math.abs(nearest.pixels(viewport()) - height)
      )
        nearest = candidate;
    }
    chosen = nearest;
  }

  function drag(event: PointerEvent): void {
    const dialog = element;
    const grabber = event.currentTarget;
    if (
      dialog == null ||
      event.button !== 0 ||
      !(grabber instanceof HTMLElement)
    )
      return;
    grabber.setPointerCapture(event.pointerId);
    const start = event.clientY;
    const height = dialog.getBoundingClientRect().height;
    let isMoving = false;
    const move = (next: PointerEvent): void => {
      const distance = next.clientY - start;
      if (Math.abs(distance) > 4) isMoving = true;
      if (isMoving)
        dragged = Math.min(
          Math.max(height - distance, 0),
          Math.max(viewport() - 48, 0),
        );
    };
    const end = (): void => {
      grabber.removeEventListener("pointermove", move);
      grabber.removeEventListener("pointerup", end);
      grabber.removeEventListener("pointercancel", end);
      const last = dragged;
      dragged = null;
      if (!isMoving || last == null) return;
      wasDragged = true;
      settle(last);
    };
    grabber.addEventListener("pointermove", move);
    grabber.addEventListener("pointerup", end);
    grabber.addEventListener("pointercancel", end);
  }
</script>

<svelte:element
  this={"dialog"}
  bind:this={element}
  aria-label={name}
  {...modifiers.forwarded(rest)}
  {...attributes}
  {...typeof window === "undefined" && open ? { open: true } : {}}
  role={role === "alertdialog" ? "alertdialog" : undefined}
  closedby={closedby === "none" ? "none" : undefined}
  class={["sn-dialog", className]}
  style={presentationStyle}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
  data-kind={kind}
  data-sizing={typeof sizing === "string" && sizings.has(sizing)
    ? sizing
    : undefined}
  data-edge={typeof arrowedge === "string" && edges.has(arrowedge)
    ? arrowedge
    : undefined}
  data-anchored={isAnchored ? "" : undefined}
>
  {#if hasGrabber}
    <button
      type="button"
      class="sn-grabber"
      aria-label={strings.sheetGrabber}
      onclick={cycle}
      onpointerdown={drag}
    ></button>
  {/if}
  {#if isMounted || open}
    <div class="sn-dialog-body" {@attach behaviors.scroller}>
      {@render children?.()}
    </div>
  {/if}
</svelte:element>

<style>
  .sn-dialog {
    position: fixed;
    z-index: 10;
    box-sizing: border-box;
    max-inline-size: none;
    max-block-size: none;
    padding: 0;
    overflow: hidden;
    color: var(--sn-label);
    background: var(--sn-grouped);
    border: 0;
  }

  .sn-dialog[open] {
    display: flex;
    flex-direction: column;
  }

  .sn-dialog::backdrop {
    background: rgb(0 0 0 / 0.25);
  }

  .sn-dialog-body {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .sn-dialog-body > :global(*) {
    flex-shrink: 0;
  }

  .sn-dialog-body > :global(.sn-stack) {
    flex: 1;
    min-block-size: 0;
  }

  .sn-dialog[data-kind="sheet"] {
    inset: auto 0 0;
    margin: 0;
    inline-size: 100%;
    block-size: var(--sn-sheet-height);
    border-start-start-radius: var(--sn-presentation-radius, 0.75rem);
    border-start-end-radius: var(--sn-presentation-radius, 0.75rem);
    box-shadow: 0 0 1.5rem rgb(0 0 0 / 0.15);
  }

  .sn-dialog[data-kind="full-screen"] {
    inset: 0;
    margin: 0;
    inline-size: 100%;
    block-size: 100%;
    background: var(--sn-background);
  }

  .sn-dialog[data-kind="full-screen"]::backdrop,
  .sn-dialog[data-anchored]::backdrop {
    background: transparent;
  }

  .sn-dialog[data-kind="alert"] {
    inset: 0;
    margin: auto;
    inline-size: min(17rem, 100% - 2rem);
    block-size: fit-content;
    text-align: center;
    background: light-dark(rgb(242 242 247 / 0.94), rgb(44 44 46 / 0.94));
    border-radius: var(--sn-presentation-radius, 0.875rem);
    backdrop-filter: blur(20px) saturate(180%);
  }

  .sn-dialog[data-kind="alert"] .sn-dialog-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    padding-block-start: 1.25rem;
  }

  .sn-dialog[data-kind="alert"] .sn-dialog-body > :global(:not(button)) {
    margin: 0 1rem 0.5rem;
    font-size: 0.8125rem;
  }

  .sn-dialog[data-kind="alert"]
    .sn-dialog-body
    > :global(:is(h1, h2, h3, h4, h5, h6)) {
    margin-block-end: 0.25rem;
    font-size: 1.0625rem;
    font-weight: 600;
  }

  .sn-dialog[data-kind="alert"] .sn-dialog-body > :global(input) {
    margin-block: 0.25rem 1rem;
    padding: 0.375rem 0.5rem;
    color: inherit;
    font: inherit;
    font-size: 0.8125rem;
    background: var(--sn-background);
    border: 0.5px solid var(--sn-separator);
    border-radius: 0.375rem;
  }

  .sn-dialog[data-kind="alert"] .sn-dialog-body > :global(button) {
    order: 2;
    padding: 0.6875rem 1rem;
    border-block-start: 0.5px solid var(--sn-separator);
  }

  .sn-dialog[data-kind="alert"]
    .sn-dialog-body:has(> :global(button ~ button)):not(
      :has(> :global(button ~ button ~ button))
    ) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .sn-dialog[data-kind="alert"]
    .sn-dialog-body:has(> :global(button ~ button)):not(
      :has(> :global(button ~ button ~ button))
    )
    > :global(:not(button)) {
    grid-column: 1 / -1;
  }

  .sn-dialog[data-kind="alert"]
    .sn-dialog-body:has(> :global(button ~ button)):not(
      :has(> :global(button ~ button ~ button))
    )
    > :global(button[data-role="cancel"]) {
    order: 1;
  }

  .sn-dialog[data-kind="alert"]
    .sn-dialog-body:has(> :global(button ~ button)):not(
      :has(> :global(button ~ button ~ button))
    )
    > :global(button:not([data-role="cancel"]) ~ button),
  .sn-dialog[data-kind="alert"]
    .sn-dialog-body:has(> :global(button ~ button)):not(
      :has(> :global(button ~ button ~ button))
    )
    > :global(button[data-role="cancel"] ~ button) {
    border-inline-start: 0.5px solid var(--sn-separator);
  }

  .sn-dialog[data-kind="alert"]
    .sn-dialog-body
    > :global(button[data-role="cancel"]),
  .sn-dialog[data-kind="actions"]
    .sn-dialog-body
    > :global(button[data-role="cancel"]) {
    font-weight: 600;
  }

  .sn-dialog[data-kind="alert"]
    .sn-dialog-body:has(> :global(button ~ button ~ button))
    > :global(button[data-role="cancel"]) {
    order: 3;
  }

  .sn-dialog .sn-dialog-body > :global(button[data-role="destructive"]) {
    color: var(--sn-destructive);
  }

  .sn-dialog[data-kind="actions"] {
    inset: auto 0 0;
    margin: 0 auto 0.5rem;
    inline-size: min(100% - 1rem, 28rem);
    block-size: fit-content;
    text-align: center;
    background: none;
  }

  .sn-dialog[data-kind="actions"] .sn-dialog-body > :global(*) {
    margin: 0;
    background: light-dark(rgb(242 242 247 / 0.94), rgb(44 44 46 / 0.94));
  }

  .sn-dialog[data-kind="actions"]
    .sn-dialog-body
    > :global(:not(button):first-child) {
    padding-block-start: 0.875rem;
  }

  .sn-dialog[data-kind="actions"] .sn-dialog-body > :global(:not(button)) {
    padding: 0.25rem 1rem;
    color: var(--sn-secondary-label);
    font-size: 0.8125rem;
  }

  .sn-dialog[data-kind="actions"]
    .sn-dialog-body
    > :global(:is(h1, h2, h3, h4, h5, h6)) {
    font-weight: 600;
  }

  .sn-dialog[data-kind="actions"] .sn-dialog-body > :global(button) {
    padding: 1rem;
    font-size: 1.25rem;
    border-block-start: 0.5px solid var(--sn-separator);
  }

  .sn-dialog[data-kind="actions"] .sn-dialog-body > :global(:first-child) {
    border-block-start: 0;
    border-start-start-radius: 0.875rem;
    border-start-end-radius: 0.875rem;
  }

  .sn-dialog[data-kind="actions"]
    .sn-dialog-body
    > :global(:nth-last-child(1 of :not([data-role="cancel"]))) {
    padding-block-end: 1rem;
    border-end-start-radius: 0.875rem;
    border-end-end-radius: 0.875rem;
  }

  .sn-dialog[data-kind="actions"]
    .sn-dialog-body
    > :global(button[data-role="cancel"]) {
    order: 1;
    margin-block-start: 0.5rem;
    background: var(--sn-secondary-grouped);
    border: 0;
    border-radius: 0.875rem;
  }

  .sn-dialog[data-anchored] {
    inset: auto;
    margin: 0.5rem;
    inline-size: max-content;
    max-inline-size: min(20rem, 100vw - 1rem);
    block-size: fit-content;
    max-block-size: 70dvh;
    background: var(--sn-secondary-grouped);
    border-radius: var(--sn-presentation-radius, 0.8125rem);
    box-shadow: 0 0.5rem 2rem rgb(0 0 0 / 0.2);
    position-area: bottom;
    position-try-fallbacks: flip-block, flip-inline;
  }

  .sn-dialog[data-anchored][data-edge="bottom"] {
    position-area: top;
  }

  .sn-dialog[data-anchored][data-edge="leading"] {
    position-area: inline-end;
  }

  .sn-dialog[data-anchored][data-edge="trailing"] {
    position-area: inline-start;
  }

  .sn-dialog[data-anchored] .sn-dialog-body > :global(*) {
    background: none;
    border-radius: 0;
  }

  .sn-dialog[data-anchored][data-kind="actions"]
    .sn-dialog-body
    > :global(button) {
    font-size: 1.0625rem;
  }

  .sn-dialog[data-anchored][data-kind="actions"]
    .sn-dialog-body
    > :global(button[data-role="cancel"]) {
    display: none;
  }

  .sn-grabber {
    position: absolute;
    z-index: 1;
    inset-block-start: 0;
    inset-inline: 0;
    box-sizing: content-box;
    inline-size: 2.25rem;
    block-size: 0.3125rem;
    margin-inline: auto;
    padding: 0.3125rem 1rem 0.5rem;
    background: var(--sn-separator);
    background-clip: content-box;
    border-radius: 1rem;
    cursor: grab;
    touch-action: none;
  }

  @media (width >= 48rem) {
    .sn-dialog[data-kind="sheet"] {
      inset: 0;
      margin: auto;
      inline-size: min(44rem, 100% - 2rem);
      block-size: min(52rem, 100dvh - 4rem);
      border-radius: var(--sn-presentation-radius, 0.75rem);
    }

    .sn-dialog[data-kind="sheet"][data-sizing="form"] {
      inline-size: min(33.75rem, 100% - 2rem);
      block-size: min(38.75rem, 100dvh - 4rem);
    }

    .sn-dialog[data-kind="sheet"][data-sizing="fitted"] {
      inline-size: fit-content;
      max-inline-size: calc(100% - 2rem);
      block-size: fit-content;
      max-block-size: calc(100dvh - 4rem);
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .sn-dialog {
      transition:
        translate 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
        opacity 0.2s,
        display 0.35s allow-discrete,
        overlay 0.35s allow-discrete;
    }

    .sn-dialog:not([open]) {
      opacity: 0;
    }

    .sn-dialog:is([data-kind="sheet"], [data-kind="full-screen"]):not([open]),
    .sn-dialog:not([data-anchored])[data-kind="actions"]:not([open]) {
      translate: 0 100vh;
      opacity: 1;
    }

    @starting-style {
      .sn-dialog[open] {
        opacity: 0;
      }

      .sn-dialog:is([data-kind="sheet"], [data-kind="full-screen"])[open],
      .sn-dialog:not([data-anchored])[data-kind="actions"][open] {
        translate: 0 100vh;
        opacity: 1;
      }
    }
  }
</style>

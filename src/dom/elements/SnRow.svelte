<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import { tick, untrack } from "svelte";
  import { on } from "svelte/events";
  import type { Edge } from "../rows.svelte.ts";
  import { announce } from "../app.ts";
  import { RowModel, rowsOf, setRow } from "../rows.svelte.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";

  type Tray = { kind: "delete" | "custom"; isFull: boolean };

  const { children }: { children?: Snippet } = $props();

  const group = rowsOf();
  const row = new RowModel();
  setRow(group == null ? null : row);

  let element: HTMLLIElement | undefined = $state();
  let offset = $state(0);
  let isSwiping = $state(false);
  let isConfirming = $state(false);

  let gesture: {
    id: number;
    x: number;
    y: number;
    start: number;
    sign: number;
    width: number;
    extents: Record<Edge, number>;
    closesOnTap: boolean;
  } | null = null;
  let isSuppressing = false;
  let isPressing = false;
  let reorder: {
    id: number;
    y: number;
    from: number;
    rects: Array<DOMRect>;
  } | null = null;

  const dragOwners =
    ".sn-row-control, input, select, textarea, [draggable='true'], [role='slider']";

  const steps = new Map([
    ["ArrowUp", -1],
    ["ArrowDown", 1],
  ]);

  const label = $derived(isEditing() && element != null ? textOf(element) : "");
  const parts = $derived.by(() => {
    const list: Array<"content" | "delete" | "move" | Edge> = [];
    if (isEditing() && group?.deletes === true) list.push("delete");
    list.push("content");
    if (isEditing() && group?.moves === true) list.push("move");
    list.push("leading", "trailing");
    return list;
  });
  const isOpen = $derived(offset !== 0 && !isSwiping);
  const shift = $derived(group?.shift(element) ?? 0);
  const lift = $derived(
    group?.drag != null && group.drag.row === element
      ? group.drag.offset
      : null,
  );

  function isRow(): boolean {
    return group != null && !row.holdsSection;
  }

  function isEditing(): boolean {
    return isRow() && group?.editing === true;
  }

  function tray(edge: Edge): Tray | null {
    if (group == null || row.holdsSection) return null;
    if (group.editing)
      return edge === "trailing" && group.deletes && isConfirming
        ? { kind: "delete", isFull: false }
        : null;
    const custom = row.on(edge);
    if (custom != null)
      return custom.children == null
        ? null
        : { kind: "custom", isFull: custom.isFull };
    return edge === "trailing" && group.deletes
      ? { kind: "delete", isFull: true }
      : null;
  }

  function trayElement(edge: Edge): HTMLElement | null {
    return (
      element?.querySelector<HTMLElement>(
        `:scope > .sn-swipe[data-edge="${edge}"]`,
      ) ?? null
    );
  }

  function textOf(item: HTMLElement): string {
    const parts: Array<string> = [];
    for (const node of item.childNodes) {
      if (node instanceof HTMLElement) {
        if (!node.classList.contains("sn-row-part")) parts.push(node.innerText);
      } else if (node.nodeType === Node.TEXT_NODE) {
        parts.push(node.textContent ?? "");
      }
    }
    return parts.join(" ").replaceAll(/\s+/g, " ").trim();
  }

  function extentOf(edge: Edge): number {
    let extent = 0;
    for (const action of trayElement(edge)?.children ?? [])
      extent += action.getBoundingClientRect().width;
    return extent;
  }

  function open(edge: Edge, extent = extentOf(edge)): void {
    offset = edge === "trailing" ? -extent : extent;
  }

  function close(): void {
    offset = 0;
    isConfirming = false;
  }

  function canSwipe(): boolean {
    if (element == null || isEditing()) return false;
    if (element.closest('[aria-disabled="true"]') != null) return false;
    return tray("leading") != null || tray("trailing") != null;
  }

  function clamp(value: number, width: number): number {
    const least = tray("trailing") == null ? 0 : -width;
    const most = tray("leading") == null ? 0 : width;
    return Math.min(Math.max(value, least), most);
  }

  function isInTray(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(".sn-swipe") != null;
  }

  function run(edge: Edge): void {
    const current = tray(edge);
    const first = trayElement(edge)?.querySelector<HTMLElement>(
      "button, [role='button']",
    );
    close();
    if (current?.kind === "delete") {
      remove();
      return;
    }
    if (first == null || first.matches(":disabled, [aria-disabled='true']"))
      return;
    first.click();
  }

  function settle(width: number, extents: Record<Edge, number>): void {
    const edge: Edge = offset < 0 ? "trailing" : "leading";
    const current = tray(edge);
    const extent = extents[edge];
    const distance = Math.abs(offset);
    if (current == null || distance === 0) close();
    else if (current.isFull && distance >= Math.max(width / 2, extent + 32))
      run(edge);
    else if (distance >= extent / 2) open(edge, extent);
    else close();
  }

  function release(): void {
    isPressing = false;
    window.removeEventListener("pointerup", release, true);
    window.removeEventListener("pointercancel", release, true);
  }

  function scrollsSideways(node: Element): boolean {
    if (node.scrollWidth <= node.clientWidth) return false;
    const { overflowX } = getComputedStyle(node);
    return overflowX === "auto" || overflowX === "scroll";
  }

  function ownsDrag(target: EventTarget | null): boolean {
    if (target instanceof HTMLElement && target.isContentEditable) return true;
    for (
      let node = target instanceof Element ? target : null;
      node != null && node !== element;
      node = node.parentElement
    ) {
      if (node.matches(dragOwners) || scrollsSideways(node)) return true;
    }
    return false;
  }

  function pointerdown(event: PointerEvent): void {
    isSuppressing = false;
    gesture = null;
    isPressing = true;
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    if (event.button !== 0 || !event.isPrimary || element == null) return;
    if (!canSwipe()) return;
    const { target } = event;
    if (ownsDrag(target)) return;
    gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: offset,
      sign: getComputedStyle(element).direction === "rtl" ? -1 : 1,
      width: element.clientWidth,
      extents: { leading: extentOf("leading"), trailing: extentOf("trailing") },
      closesOnTap: offset !== 0 && !isInTray(target),
    };
    if (gesture.closesOnTap) isSuppressing = true;
  }

  function pointermove(event: PointerEvent): void {
    if (gesture == null || event.pointerId !== gesture.id || element == null)
      return;
    const dx = (event.clientX - gesture.x) * gesture.sign;
    const dy = event.clientY - gesture.y;
    if (!isSwiping) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        gesture = null;
        return;
      }
      isSwiping = true;
      isSuppressing = true;
      element.setPointerCapture(event.pointerId);
      getSelection()?.removeAllRanges();
    }
    offset = clamp(gesture.start + dx, gesture.width);
  }

  function pointerup(event: PointerEvent): void {
    if (gesture == null || event.pointerId !== gesture.id) return;
    const { width, extents, closesOnTap } = gesture;
    gesture = null;
    setTimeout(() => {
      isSuppressing = false;
    });
    if (isSwiping) {
      isSwiping = false;
      settle(width, extents);
    } else if (closesOnTap) {
      close();
    }
  }

  function pointercancel(event: PointerEvent): void {
    if (gesture == null || event.pointerId !== gesture.id) return;
    gesture = null;
    isSwiping = false;
    isSuppressing = false;
    close();
  }

  function clickcapture(event: MouseEvent): void {
    if (!isSuppressing || !event.isTrusted) return;
    isSuppressing = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function dragstart(event: DragEvent): void {
    const { target } = event;
    if (
      gesture != null &&
      !(target instanceof Element && target.closest('[draggable="true"]'))
    )
      event.preventDefault();
  }

  const gestures: Attachment<HTMLLIElement> = (item) => {
    const removers = [
      on(item, "pointerdown", pointerdown),
      on(item, "pointermove", pointermove),
      on(item, "pointerup", pointerup),
      on(item, "pointercancel", pointercancel),
      on(item, "dragstart", dragstart),
      on(item, "click", clickcapture, { capture: true }),
    ];
    return () => {
      for (const remover of removers) remover();
      release();
    };
  };

  function trayEvents(edge: Edge): Attachment<HTMLDivElement> {
    return (node) => {
      const focusin = (): void => {
        if (!isSwiping) open(edge);
      };
      const focusout = (event: FocusEvent): void => {
        const next = event.relatedTarget;
        if (next instanceof Node && node.contains(next)) return;
        if (!isSwiping && !isPressing) close();
      };
      const click = (): void => {
        if (offset !== 0) close();
      };
      const keydown = (event: KeyboardEvent): void => {
        if (event.key !== "Escape" || !isConfirming) return;
        event.preventDefault();
        element?.querySelector<HTMLElement>(":scope > .sn-row-delete")?.focus();
        close();
      };
      const removers = [
        on(node, "focusin", focusin),
        on(node, "focusout", focusout),
        on(node, "click", click),
        on(node, "keydown", keydown),
      ];
      return () => {
        for (const remover of removers) remover();
      };
    };
  }

  async function confirm(): Promise<void> {
    if (isConfirming) {
      close();
      return;
    }
    isConfirming = true;
    await tick();
    open("trailing");
    trayElement("trailing")?.querySelector<HTMLElement>("button")?.focus();
  }

  function remove(): void {
    const item = element;
    if (group == null || item == null) return;
    const index = group.indexOf(item);
    const hadFocus = item.contains(document.activeElement);
    close();
    group.delete(item);
    if (!hadFocus) return;
    void tick().then(() => {
      if (item.isConnected) return;
      const rows = group.rows();
      const next = rows[index] ?? rows[index - 1];
      next?.querySelector<HTMLElement>(":scope > .sn-row-delete")?.focus();
    });
  }

  function moved(from: number, handle: HTMLElement): void {
    const item = element;
    if (group == null || item == null) return;
    void tick().then(() => {
      if (!handle.isConnected) return;
      if (document.activeElement !== handle) handle.focus();
      const rows = group.rows();
      const index = rows.indexOf(item);
      if (index !== -1 && index !== from)
        announce(strings.movedTo(index + 1, rows.length));
    });
  }

  function nudge(event: KeyboardEvent): void {
    const step = steps.get(event.key);
    if (step == null || group == null || element == null) return;
    event.preventDefault();
    const from = group.indexOf(element);
    group.move(from, from + step);
    if (event.currentTarget instanceof HTMLElement)
      moved(from, event.currentTarget);
  }

  function grab(event: PointerEvent): void {
    if (event.button !== 0 || group == null || element == null) return;
    const rows = group.rows();
    const from = rows.indexOf(element);
    if (from === -1 || !(event.currentTarget instanceof HTMLElement)) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rects = rows.map((candidate) => candidate.getBoundingClientRect());
    reorder = { id: event.pointerId, y: event.clientY, from, rects };
    group.drag = {
      row: element,
      from,
      to: from,
      extent: rects[from]?.height ?? 0,
      offset: 0,
    };
  }

  function drag(event: PointerEvent): void {
    const current = group?.drag;
    if (reorder == null || current == null || event.pointerId !== reorder.id)
      return;
    const { from, rects } = reorder;
    const own = rects[from];
    if (own == null || group == null) return;
    const delta = event.clientY - reorder.y;
    const center = own.top + own.height / 2 + delta;
    let to = from;
    for (const [index, rect] of rects.entries()) {
      const middle = rect.top + rect.height / 2;
      if (index < from && center < middle && to === from) to = index;
      if (index > from && center > middle) to = index;
    }
    group.drag = { ...current, to, offset: delta };
  }

  function drop(event: PointerEvent): void {
    if (reorder == null || group == null || event.pointerId !== reorder.id)
      return;
    const { from } = reorder;
    const to = group.drag?.to ?? from;
    reorder = null;
    group.drag = null;
    group.move(from, to);
  }

  function cancelDrag(): void {
    reorder = null;
    if (group != null) group.drag = null;
  }

  $effect(() => {
    void isEditing();
    untrack(close);
  });

  $effect(() => {
    const hasLeading = tray("leading") != null;
    const hasTrailing = tray("trailing") != null;
    untrack(() => {
      if ((offset > 0 && !hasLeading) || (offset < 0 && !hasTrailing)) close();
    });
  });

  $effect(() => {
    if (!isOpen) return;
    const outside = (event: PointerEvent): void => {
      const { target } = event;
      if (!(target instanceof Node) || element?.contains(target) !== true)
        close();
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  });
</script>

{#snippet swipe(edge: Edge)}
  {#if tray(edge) != null}
    <div
      class="sn-row-part sn-swipe"
      data-edge={edge}
      {@attach trayEvents(edge)}
    >
      {#if tray(edge)?.kind === "custom"}
        {@render row.on(edge)?.children?.()}
      {:else}
        <button type="button" class="sn-swipe-delete" onclick={remove}
          >{strings.delete}</button
        >
      {/if}
    </div>
  {/if}
{/snippet}

<li
  bind:this={element}
  {@attach group?.row}
  {@attach gestures}
  class="sn-row"
  style:--sn-swipe={offset === 0 ? undefined : `${String(offset)}px`}
  style:translate={lift == null
    ? shift === 0
      ? undefined
      : `0 ${String(shift)}px`
    : `0 ${String(lift)}px`}
  data-swiping={isSwiping ? "" : undefined}
  data-lifted={lift == null ? undefined : ""}
  data-shifting={group?.drag != null && lift == null ? "" : undefined}
>
  {#each parts as part (part)}
    {#if part === "content"}
      {@render children?.()}
    {:else if part === "delete"}
      <button
        type="button"
        class="sn-row-part sn-row-control sn-row-delete"
        aria-label={strings.deleteRow(label)}
        aria-expanded={isConfirming}
        onclick={confirm}
      >
        <Glyph name="minus" />
      </button>
    {:else if part === "move"}
      <button
        type="button"
        class="sn-row-part sn-row-control sn-row-move"
        aria-label={strings.reorderRow(label)}
        aria-keyshortcuts="ArrowUp ArrowDown"
        onkeydown={nudge}
        onpointerdown={grab}
        onpointermove={drag}
        onpointerup={drop}
        onpointercancel={cancelDrag}
      >
        <Glyph name="reorder" />
      </button>
    {:else}
      {@render swipe(part)}
    {/if}
  {/each}
</li>

<style>
  .sn-row:has(> .sn-swipe) {
    position: relative;
    overflow: clip;
    touch-action: pan-y;
  }

  .sn-row:dir(rtl) {
    --sn-swipe-sign: -1;
  }

  .sn-row:has(> .sn-swipe) > :global(:not(.sn-swipe)) {
    translate: calc(var(--sn-swipe, 0px) * var(--sn-swipe-sign, 1)) 0;
    transition: translate 0.25s ease;
  }

  .sn-row[data-swiping] {
    user-select: none;
  }

  .sn-row[data-swiping] > :global(*) {
    transition: none;
  }

  .sn-swipe {
    --sn-tint: light-dark(#6c6c70, #636366);
    position: absolute;
    inset-block: 0;
    display: flex;
    overflow: clip;
    transition: inline-size 0.25s ease;
  }

  .sn-swipe[data-edge="leading"] {
    inset-inline-start: 0;
    inline-size: max(0px, var(--sn-swipe, 0px));
  }

  .sn-swipe[data-edge="trailing"] {
    inset-inline-end: 0;
    flex-direction: row-reverse;
    inline-size: max(0px, -1 * var(--sn-swipe, 0px));
  }

  .sn-swipe > :global(*) {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    box-sizing: border-box;
    min-inline-size: 4.625rem;
    padding: 0 1rem;
    color: white;
    background: var(--sn-tint);
    border-radius: 0;
    white-space: nowrap;
  }

  .sn-swipe > :global(:first-child) {
    flex-grow: 1;
  }

  .sn-swipe > :global([data-role="destructive"]),
  .sn-swipe > .sn-swipe-delete {
    --sn-tint: var(--sn-destructive-fill);
  }

  .sn-swipe > :global(*) :global(.sn-label-icon) {
    color: inherit;
  }

  .sn-swipe > :global(:focus-visible) {
    outline-offset: -4px;
    outline-color: white;
  }

  .sn-row:has(> .sn-row-control) {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .sn-row:has(> .sn-row-control) > :global(:not(.sn-row-part)) {
    flex: 1;
    min-inline-size: 0;
  }

  .sn-row-delete {
    display: grid;
    place-items: center;
    inline-size: 1.375rem;
    block-size: 1.375rem;
    color: white;
    background: var(--sn-destructive);
    border-radius: 50%;
    transition: rotate 0.25s ease;
  }

  .sn-row-delete[aria-expanded="true"] {
    rotate: -90deg;
  }

  .sn-row-move {
    display: grid;
    place-items: center;
    color: var(--sn-secondary-label);
    cursor: grab;
    touch-action: none;
  }

  .sn-row[data-lifted] {
    position: relative;
    z-index: 1;
    box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 0.2);
  }

  .sn-row[data-shifting] {
    transition: translate 0.2s ease;
  }
</style>

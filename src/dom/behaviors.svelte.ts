import type { Attachment } from "svelte/attachments";
import { tick, untrack } from "svelte";
import { isSet } from "./modifiers.ts";

type Binding = {
  get: (...parts: Array<unknown>) => unknown;
  set?: (value: unknown, ...parts: Array<unknown>) => void;
  parts?: () => Array<unknown>;
};

type Phase = "idle" | "tracking" | "interacting" | "decelerating" | "animating";

type Point = { x: number; y: number };

const tags = new WeakMap<Element, () => unknown>();
const focusIDs = new WeakMap<Element, () => unknown>();
const scopes = new WeakSet<Element>();
const focusable =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])';

function read(binding: Binding): unknown {
  return binding.get(...(binding.parts?.() ?? [])) ?? null;
}

function write(binding: Binding, value: unknown): void {
  untrack(() => binding.set?.(value, ...(binding.parts?.() ?? [])));
}

function dispatch(element: Element, type: string, detail: unknown): void {
  element.dispatchEvent(new CustomEvent(type, { detail }));
}

function rounded(value: number): number {
  return Math.round(value * 100) / 100;
}

function keyOf(
  element: Element,
  name: string,
  store: WeakMap<Element, () => unknown>,
): unknown {
  const get = store.get(element);
  return get == null ? element.getAttribute(name) : (untrack(get) ?? null);
}

function label(
  element: Element,
  name: string,
  store: WeakMap<Element, () => unknown>,
  get: () => unknown,
): void {
  store.set(element, get);
  $effect(() => {
    const value: unknown = get();
    element.toggleAttribute(name, value != null);
    if (value != null) element.setAttribute(name, String(value));
  });
}

const resize: Attachment = (element) => {
  let last = "";
  const observer = new ResizeObserver(([entry]) => {
    const [box] = entry?.borderBoxSize ?? [];
    if (box == null) return;
    const isVertical =
      getComputedStyle(element).writingMode.startsWith("vertical");
    const width = rounded(isVertical ? box.blockSize : box.inlineSize);
    const height = rounded(isVertical ? box.inlineSize : box.blockSize);
    const key = `${String(width)} ${String(height)}`;
    if (key === last) return;
    last = key;
    dispatch(element, "resize", { width, height });
  });
  observer.observe(element, { box: "border-box" });
  return () => {
    observer.disconnect();
  };
};

const scroller: Attachment<HTMLElement> = (element) => {
  if (element.hasAttribute("tabindex")) return;
  const update = (): void => {
    if (element.querySelector(focusable) == null) element.tabIndex = 0;
    else element.removeAttribute("tabindex");
  };
  update();
  const observer = new MutationObserver(update);
  observer.observe(element, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    element.removeAttribute("tabindex");
  };
};

const slider: Attachment<HTMLElement> = (element) => {
  const isFocusable = element.hasAttribute("tabindex");
  if (!isFocusable) element.tabIndex = 0;
  const update = (): void => {
    for (const control of element.querySelectorAll<HTMLElement>(focusable)) {
      control.tabIndex = -1;
      control.setAttribute("aria-hidden", "true");
    }
  };
  update();
  const observer = new MutationObserver(update);
  observer.observe(element, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    if (!isFocusable) element.removeAttribute("tabindex");
  };
};

function tag(get: () => unknown): Attachment {
  return (element) => {
    label(element, "tag", tags, get);
  };
}

function canScroll(element: Element): boolean {
  const { overflowX, overflowY } = getComputedStyle(element);
  return [overflowX, overflowY].some(
    (overflow) => overflow === "auto" || overflow === "scroll",
  );
}

function scrollerOf(
  element: HTMLElement,
  isNearest: boolean,
): HTMLElement | null {
  if (canScroll(element)) return element;
  if (!isNearest) return null;
  let parent = element.parentElement;
  while (parent != null && parent !== document.body) {
    if (canScroll(parent)) return parent;
    parent = parent.parentElement;
  }
  return null;
}

function disableScrolling(scroller: HTMLElement, get: () => unknown): void {
  $effect(() => {
    if (!isSet(get())) return;
    scroller.dataset.snScrollDisabled = "";
    return () => {
      delete scroller.dataset.snScrollDisabled;
    };
  });
}

function trackPhase(element: Element, scroller: HTMLElement): () => void {
  let phase: Phase = "idle";
  let touches = 0;
  let isPressing = false;
  let wheeled = -Infinity;
  let last = {
    x: scroller.scrollLeft,
    y: scroller.scrollTop,
    time: performance.now(),
  };
  let undriven = 0;
  let velocity: Point = { x: 0, y: 0 };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hasScrollEnd = "onscrollend" in window;
  const change = (next: Phase): void => {
    if (next === phase) return;
    phase = next;
    const isMoving = next === "interacting" || next === "decelerating";
    dispatch(
      element,
      "snscrollphase",
      isMoving ? { phase: next, velocity } : { phase: next },
    );
  };
  const settle = (): void => {
    clearTimeout(timer);
    undriven = 0;
    change(touches > 0 ? "tracking" : "idle");
  };
  const touched = (event: TouchEvent): void => {
    touches = event.touches.length;
    if (phase !== "interacting") change("tracking");
  };
  const lifted = (event: TouchEvent): void => {
    touches = event.touches.length;
    if (touches > 0) return;
    if (phase === "interacting") change("decelerating");
    else if (phase === "tracking") change("idle");
  };
  const pressed = (event: PointerEvent): void => {
    if (event.pointerType !== "touch" && event.button === 0) isPressing = true;
  };
  const released = (): void => {
    isPressing = false;
  };
  const wheel = (event: WheelEvent): void => {
    wheeled = event.timeStamp;
  };
  const scrolled = (event: Event): void => {
    const x = scroller.scrollLeft;
    const y = scroller.scrollTop;
    const elapsed = event.timeStamp - last.time;
    if (elapsed > 0)
      velocity = {
        x: rounded(((x - last.x) / elapsed) * 1000),
        y: rounded(((y - last.y) / elapsed) * 1000),
      };
    last = { x, y, time: event.timeStamp };
    const isDriven =
      touches > 0 || isPressing || event.timeStamp - wheeled < 100;
    if (isDriven) change("interacting");
    else if (phase === "interacting") change("decelerating");
    else if (phase !== "decelerating") {
      undriven += 1;
      if (undriven > 1) change("animating");
    }
    if (hasScrollEnd) return;
    clearTimeout(timer);
    timer = setTimeout(settle, 150);
  };
  const options = { passive: true };
  scroller.addEventListener("touchstart", touched, options);
  scroller.addEventListener("touchend", lifted, options);
  scroller.addEventListener("touchcancel", lifted, options);
  scroller.addEventListener("pointerdown", pressed, options);
  scroller.addEventListener("wheel", wheel, options);
  scroller.addEventListener("scroll", scrolled, options);
  scroller.addEventListener("scrollend", settle);
  addEventListener("pointerup", released, options);
  addEventListener("pointercancel", released, options);
  return () => {
    clearTimeout(timer);
    scroller.removeEventListener("touchstart", touched);
    scroller.removeEventListener("touchend", lifted);
    scroller.removeEventListener("touchcancel", lifted);
    scroller.removeEventListener("pointerdown", pressed);
    scroller.removeEventListener("wheel", wheel);
    scroller.removeEventListener("scroll", scrolled);
    scroller.removeEventListener("scrollend", settle);
    removeEventListener("pointerup", released);
    removeEventListener("pointercancel", released);
  };
}

function viewportOf(scroller: Element): DOMRect {
  const box = scroller.getBoundingClientRect();
  return new DOMRect(
    box.left + scroller.clientLeft,
    box.top + scroller.clientTop,
    scroller.clientWidth,
    scroller.clientHeight,
  );
}

function isHorizontal(scroller: Element): boolean {
  return (
    scroller.scrollWidth > scroller.clientWidth &&
    scroller.scrollHeight <= scroller.clientHeight
  );
}

function isRightToLeft(scroller: Element): boolean {
  return getComputedStyle(scroller).direction === "rtl";
}

function axisOf(scroller: Element): "vertical" | "ltr" | "rtl" {
  if (!isHorizontal(scroller)) return "vertical";
  return isRightToLeft(scroller) ? "rtl" : "ltr";
}

function spanOf(
  box: DOMRect,
  axis: "vertical" | "ltr" | "rtl",
): [start: number, end: number] {
  switch (axis) {
    case "vertical": {
      return [box.top, box.bottom];
    }
    case "ltr": {
      return [box.left, box.right];
    }
    case "rtl": {
      return [-box.right, -box.left];
    }
  }
}

function rowAtTop(element: Element, scroller: Element): Element | null {
  const axis = axisOf(scroller);
  const [viewStart, viewEnd] = spanOf(viewportOf(scroller), axis);
  for (const row of element.querySelectorAll("[tag]")) {
    const [start, end] = spanOf(row.getBoundingClientRect(), axis);
    if (end > viewStart + 0.5) return start < viewEnd ? row : null;
  }
  return null;
}

function scrollToRow(scroller: Element, row: Element): Point {
  const view = viewportOf(scroller);
  const box = row.getBoundingClientRect();
  if (isHorizontal(scroller)) {
    const delta = isRightToLeft(scroller)
      ? box.right - view.right
      : box.left - view.left;
    scroller.scrollTo({
      left: scroller.scrollLeft + delta,
      behavior: "instant",
    });
  } else {
    scroller.scrollTo({
      top: scroller.scrollTop + box.top - view.top,
      behavior: "instant",
    });
  }
  return { x: scroller.scrollLeft, y: scroller.scrollTop };
}

function trackRow(
  element: Element,
  scroller: HTMLElement,
  binding: Binding,
): () => void {
  let known: unknown = null;
  let shown: Element | null = null;
  let expected: Point | null = null;
  let frame = 0;
  $effect(() => {
    const wanted = read(binding);
    untrack(() => {
      known = wanted;
      if (wanted == null) return;
      void tick().then(() => {
        if (known !== wanted) return;
        const row = [...element.querySelectorAll("[tag]")].find(
          (candidate) => keyOf(candidate, "tag", tags) === wanted,
        );
        if (row == null || row === shown) return;
        shown = row;
        expected = scrollToRow(scroller, row);
      });
    });
  });
  const update = (): void => {
    frame = 0;
    if (expected != null) {
      if (
        Math.abs(scroller.scrollLeft - expected.x) < 1 &&
        Math.abs(scroller.scrollTop - expected.y) < 1
      )
        return;
      expected = null;
    }
    shown = rowAtTop(element, scroller);
    const reported = shown == null ? null : keyOf(shown, "tag", tags);
    if (reported === known) return;
    known = reported;
    write(binding, reported);
    dispatch(element, "scrollidchange", reported);
  };
  const scrolled = (): void => {
    if (frame === 0) frame = requestAnimationFrame(update);
  };
  scroller.addEventListener("scroll", scrolled, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    scroller.removeEventListener("scroll", scrolled);
  };
}

function scroll({
  id,
  disabled,
  phase = false,
  isNearest = false,
}: {
  id?: Binding;
  disabled?: () => unknown;
  phase?: boolean;
  isNearest?: boolean;
}): Attachment {
  return (element) => {
    if (!(element instanceof HTMLElement)) return;
    const scroller = scrollerOf(element, isNearest);
    if (scroller == null) return;
    if (disabled != null) disableScrolling(scroller, disabled);
    const stops: Array<() => void> = [];
    if (phase) stops.push(trackPhase(element, scroller));
    if (id != null) stops.push(trackRow(element, scroller, id));
    return () => {
      for (const stop of stops) stop();
    };
  };
}

function scopeOf(field: Element): Element | null {
  let parent = field.parentElement;
  while (parent != null && !scopes.has(parent)) parent = parent.parentElement;
  return parent;
}

function target(field: Element): HTMLElement | SVGElement | null {
  const found = field.matches(focusable)
    ? field
    : field.querySelector(focusable);
  return found instanceof HTMLElement || found instanceof SVGElement
    ? found
    : null;
}

function trackScope(scope: HTMLElement, binding: Binding): () => void {
  scopes.add(scope);
  let known: unknown = null;
  const fieldOf = (node: EventTarget | null): Element | null => {
    if (!(node instanceof Element)) return null;
    const field = node.closest("[focusid]");
    return field != null && scope.contains(field) && scopeOf(field) === scope
      ? field
      : null;
  };
  const report = (value: unknown): void => {
    if (value === known) return;
    known = value;
    write(binding, value);
    dispatch(scope, "focuschange", value);
  };
  const move = (wanted: unknown): void => {
    if (wanted == null) {
      const { activeElement } = document;
      if (
        fieldOf(activeElement) != null &&
        activeElement instanceof HTMLElement
      )
        activeElement.blur();
      return;
    }
    const field = [...scope.querySelectorAll("[focusid]")].find(
      (candidate) =>
        scopeOf(candidate) === scope &&
        keyOf(candidate, "focusid", focusIDs) === wanted,
    );
    if (field != null) target(field)?.focus();
  };
  $effect(() => {
    const wanted = read(binding);
    untrack(() => {
      if (wanted === known) return;
      known = wanted;
      void tick().then(() => {
        if (known === wanted) move(wanted);
      });
    });
  });
  const focused = (event: FocusEvent): void => {
    const field = fieldOf(event.target);
    report(field == null ? null : keyOf(field, "focusid", focusIDs));
  };
  const blurred = (event: FocusEvent): void => {
    if (fieldOf(event.relatedTarget) == null) report(null);
  };
  scope.addEventListener("focusin", focused);
  scope.addEventListener("focusout", blurred);
  return () => {
    scopes.delete(scope);
    scope.removeEventListener("focusin", focused);
    scope.removeEventListener("focusout", blurred);
  };
}

function trackFocused(element: HTMLElement, binding: Binding): () => void {
  $effect(() => {
    const wanted = read(binding);
    untrack(() => {
      if (typeof wanted !== "boolean") return;
      void tick().then(() => {
        const field = target(element);
        if (field == null) return;
        const isFocused = document.activeElement === field;
        if (wanted && !isFocused) field.focus();
        else if (!wanted && isFocused) field.blur();
      });
    });
  });
  const focused = (event: FocusEvent): void => {
    if (event.target === target(element)) write(binding, true);
  };
  const blurred = (event: FocusEvent): void => {
    if (event.target === target(element)) write(binding, false);
  };
  element.addEventListener("focusin", focused);
  element.addEventListener("focusout", blurred);
  return () => {
    element.removeEventListener("focusin", focused);
    element.removeEventListener("focusout", blurred);
  };
}

function focus({
  scope,
  id,
  focused,
}: {
  scope?: Binding;
  id?: () => unknown;
  focused?: Binding;
}): Attachment {
  return (element) => {
    if (id != null) label(element, "focusid", focusIDs, id);
    if (!(element instanceof HTMLElement)) return;
    const stops: Array<() => void> = [];
    if (scope != null) stops.push(trackScope(element, scope));
    if (focused != null) stops.push(trackFocused(element, focused));
    return () => {
      for (const stop of stops) stop();
    };
  };
}

export default { resize, scroller, slider, tag, scroll, focus };

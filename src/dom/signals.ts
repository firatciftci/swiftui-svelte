import { releaseOf } from "./motion.ts";

type Point = { x: number; y: number };
type Send = (
  values: Record<string, unknown>,
  phase: "change" | "settle" | "end",
) => void;

function scaledValue(value: unknown, factor: number): unknown {
  if (typeof value === "number") return value * factor;
  return typeof value === "object" && value != null && !Array.isArray(value)
    ? scaled(Object.fromEntries(Object.entries(value)), factor)
    : value;
}

function scaled(
  values: Readonly<Record<string, unknown>>,
  factor: number,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values).map(([key, part]) => [
      key,
      scaledValue(part, factor),
    ]),
  );
}

function released(
  final: Record<string, unknown>,
  animation: unknown,
  send: Send,
): () => void {
  const remaining = releaseOf(animation);
  if (remaining == null) return () => {};
  const start = performance.now();
  let frame = requestAnimationFrame(function step(now) {
    const left = remaining((now - start) / 1000);
    if (left == null) {
      send({}, "settle");
      return;
    }
    send(scaled(final, left), "change");
    frame = requestAnimationFrame(step);
  });
  send(final, "change");
  return () => {
    cancelAnimationFrame(frame);
  };
}

function dragOf(
  node: HTMLElement,
  distance: number,
  release: unknown,
  send: Send,
): () => void {
  let stopRelease: (() => void) | null = null;
  let pointer: number | null = null;
  let origin: Point = { x: 0, y: 0 };
  let start: Point = { x: 0, y: 0 };
  let last = { x: 0, y: 0, time: 0 };
  let velocity: Point = { x: 0, y: 0 };
  let isActive = false;
  const stateOf = (
    event: PointerEvent,
    isMoving: boolean,
  ): Record<string, unknown> => {
    const translation = {
      x: event.clientX - origin.x,
      y: event.clientY - origin.y,
    };
    const location = { x: start.x + translation.x, y: start.y + translation.y };
    return {
      active: isMoving,
      translation,
      location,
      start,
      velocity,
      predictedEnd: {
        x: location.x + velocity.x / 4,
        y: location.y + velocity.y / 4,
      },
    };
  };
  const down = (event: PointerEvent): void => {
    if (pointer != null || event.button !== 0) return;
    pointer = event.pointerId;
    const box = node.getBoundingClientRect();
    origin = { x: event.clientX, y: event.clientY };
    start = { x: event.clientX - box.left, y: event.clientY - box.top };
    last = { ...origin, time: event.timeStamp };
    velocity = { x: 0, y: 0 };
    node.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent): void => {
    if (event.pointerId !== pointer) return;
    const moved = Math.hypot(
      event.clientX - origin.x,
      event.clientY - origin.y,
    );
    if (!isActive && moved < distance) return;
    if (!isActive) stopRelease?.();
    isActive = true;
    const elapsed = event.timeStamp - last.time;
    if (elapsed > 0)
      velocity = {
        x: ((event.clientX - last.x) / elapsed) * 1000,
        y: ((event.clientY - last.y) / elapsed) * 1000,
      };
    last = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    send(stateOf(event, true), "change");
  };
  const up = (event: PointerEvent): void => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    if (!isActive) return;
    isActive = false;
    const final = stateOf(event, false);
    send(final, "end");
    stopRelease = released(final, release, send);
  };
  const touchAction = node.style.touchAction;
  node.style.touchAction = "none";
  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", up);
  return () => {
    stopRelease?.();
    node.style.touchAction = touchAction;
    node.removeEventListener("pointerdown", down);
    node.removeEventListener("pointermove", move);
    node.removeEventListener("pointerup", up);
    node.removeEventListener("pointercancel", up);
  };
}

function scrollOf(node: HTMLElement, send: Send): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const geometryOf = (isMoving: boolean): Record<string, unknown> => ({
    active: isMoving,
    x: node.scrollLeft,
    y: node.scrollTop,
    width: node.clientWidth,
    height: node.clientHeight,
    contentWidth: node.scrollWidth,
    contentHeight: node.scrollHeight,
  });
  const settle = (): void => {
    send(geometryOf(false), "settle");
  };
  const scrolled = (): void => {
    send(geometryOf(true), "change");
    clearTimeout(timer);
    timer = setTimeout(settle, 150);
  };
  const frame = requestAnimationFrame(() => {
    send(geometryOf(false), "change");
  });
  node.addEventListener("scroll", scrolled, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    node.removeEventListener("scroll", scrolled);
  };
}

export function attachSignal(
  node: unknown,
  descriptor: { id: number } & Record<string, unknown>,
): () => void {
  if (!(node instanceof HTMLElement)) return () => {};
  const send: Send = (values, phase) => {
    __svelteSignal(descriptor.id, values, phase);
  };
  if (descriptor.kind === "scroll") return scrollOf(node, send);
  const { distance } = descriptor;
  return dragOf(
    node,
    typeof distance === "number" ? Math.max(distance, 0) : 10,
    descriptor.release,
    send,
  );
}

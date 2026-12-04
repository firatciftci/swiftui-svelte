import type { Attachment } from "svelte/attachments";

const slop = 10;

function swallow(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

function swallowNextClick(): () => void {
  const listener = { handleEvent: swallow };
  addEventListener("click", listener, { capture: true, once: true });
  return () => removeEventListener("click", listener, true);
}

export function longpress(
  handler: (event: PointerEvent) => void,
  { duration = 500 }: { duration?: number } = {},
): Attachment<HTMLElement | SVGElement> {
  return (node) => {
    const element: Element & GlobalEventHandlers = node;
    let press: {
      start: PointerEvent;
      latest: PointerEvent;
      timer: ReturnType<typeof setTimeout>;
    } | null = null;
    let release: (() => void) | null = null;

    const cancel = (): void => {
      if (press != null) clearTimeout(press.timer);
      press = null;
    };
    const fire = (): void => {
      if (press == null) return;
      const { start, latest } = press;
      press = null;
      element.setPointerCapture(start.pointerId);
      release = swallowNextClick();
      handler(latest);
    };
    const down = (event: PointerEvent): void => {
      if (!event.isPrimary || event.button !== 0) return;
      cancel();
      release?.();
      release = null;
      press = {
        start: event,
        latest: event,
        timer: setTimeout(fire, duration),
      };
    };
    const move = (event: PointerEvent): void => {
      if (press?.start.pointerId !== event.pointerId) return;
      const distance = Math.hypot(
        event.clientX - press.start.clientX,
        event.clientY - press.start.clientY,
      );
      if (distance > slop) cancel();
      else press.latest = event;
    };
    const end = (): void => {
      cancel();
      if (release == null) return;
      setTimeout(release, 0);
      release = null;
    };
    const leave = (): void => {
      if (press?.start.pointerType === "mouse") cancel();
    };
    const keepMenu = (event: Event): void => {
      if (release != null || press != null) event.preventDefault();
    };
    const keepTouch = (event: Event): void => {
      if (release != null) event.preventDefault();
    };

    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("contextmenu", keepMenu);
    element.addEventListener("touchmove", keepTouch, { passive: false });
    return () => {
      cancel();
      release?.();
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("contextmenu", keepMenu);
      element.removeEventListener("touchmove", keepTouch);
    };
  };
}

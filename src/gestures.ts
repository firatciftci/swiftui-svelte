import type { Attachment } from "svelte/attachments";

const slop = 10;

function swallow(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

function release(): void {
  removeEventListener("click", swallow, true);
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
    let isHeld = false;

    const cancel = (): void => {
      if (press != null) clearTimeout(press.timer);
      press = null;
    };
    const fire = (): void => {
      if (press == null) return;
      const { start, latest } = press;
      press = null;
      isHeld = true;
      element.setPointerCapture(start.pointerId);
      addEventListener("click", swallow, { capture: true, once: true });
      handler(latest);
    };
    const down = (event: PointerEvent): void => {
      if (!event.isPrimary || event.button !== 0) return;
      cancel();
      release();
      isHeld = false;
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
      if (!isHeld) return;
      isHeld = false;
      setTimeout(release, 0);
    };
    const leave = (): void => {
      if (press?.start.pointerType === "mouse") cancel();
    };
    const keepMenu = (event: Event): void => {
      if (isHeld || press != null) event.preventDefault();
    };
    const keepTouch = (event: Event): void => {
      if (isHeld) event.preventDefault();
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
      release();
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

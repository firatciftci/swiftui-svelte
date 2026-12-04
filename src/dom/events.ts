import type { DetailHandler } from "../elements.ts";

export function emit<Detail>(
  target: HTMLElement | undefined,
  handler: DetailHandler<Detail> | undefined,
  type: string,
  detail: Detail,
): void {
  if (target == null || handler == null) return;
  const listener = (event: Event): void => {
    handler(event as Parameters<DetailHandler<Detail>>[0]);
  };
  target.addEventListener(type, listener, { once: true });
  target.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
}

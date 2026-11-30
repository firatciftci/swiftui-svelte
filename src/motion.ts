import * as easing from "svelte/easing";
import type {
  AnimationOptions,
  Transition,
  TransitionPart,
} from "./elements.ts";

type Kind = "fade" | "fly" | "scale" | "slide" | "blur" | "flip";
type Curve = "linear" | "easeIn" | "easeOut" | "easeInOut" | "bouncy";

const curves = new Map<unknown, Curve>();
for (const [name, curve] of Object.entries(easing)) {
  let type: Curve = "easeOut";
  if (name === "linear") type = "linear";
  else if (name.endsWith("InOut")) type = "easeInOut";
  else if (name.endsWith("In")) type = "easeIn";
  else if (/^(?:back|elastic|bounce)Out$/.test(name)) type = "bouncy";
  curves.set(curve, type);
}

const defaults: Readonly<Record<Kind, Curve>> = {
  fade: "linear",
  blur: "easeInOut",
  fly: "easeOut",
  scale: "easeOut",
  slide: "easeOut",
  flip: "easeOut",
};

function number(value: unknown): number {
  const parsed =
    typeof value === "number" || typeof value === "string" ? Number(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function flyMove(params: Record<string, unknown>): Array<TransitionPart> {
  const x = number(params.x);
  const y = number(params.y);
  if (y !== 0 && Math.abs(y) >= Math.abs(x))
    return [{ move: y > 0 ? "bottom" : "top" }];
  if (x !== 0) return [{ move: x > 0 ? "trailing" : "leading" }];
  return [];
}

function scaled(start: unknown): TransitionPart {
  const size = number(start);
  return size > 0 ? { scale: size } : "scale";
}

function transition(
  kind: Kind,
  params: Record<string, unknown>,
): Transition | undefined {
  if (kind === "flip") return undefined;
  const fading: Array<TransitionPart> = params.opacity === 1 ? [] : ["opacity"];
  const parts: Record<Exclude<Kind, "flip">, Array<TransitionPart>> = {
    fade: ["opacity"],
    blur: ["blur"],
    scale: [scaled(params.start), ...fading],
    slide: [{ move: params.axis === "x" ? "leading" : "top" }, "opacity"],
    fly: [...flyMove(params), ...fading],
  };
  const chosen = parts[kind];
  return chosen.length > 1 ? chosen : chosen[0];
}

export function motion(
  kind: Kind,
  params: Record<string, unknown> = {},
): { transition: Transition | undefined; animation: AnimationOptions } {
  const type = curves.get(params.easing) ?? defaults[kind];
  const duration =
    typeof params.duration === "number"
      ? params.duration
      : kind === "flip"
        ? undefined
        : 400;
  const delay = number(params.delay);
  return {
    transition: transition(kind, params),
    animation: {
      type,
      ...(duration != null && { duration }),
      ...(delay > 0 && { delay }),
    },
  };
}

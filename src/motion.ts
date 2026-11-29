import * as easing from "svelte/easing";
import type { AnimationOptions } from "./elements.ts";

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

function name(kind: Kind, params: Record<string, unknown>): string {
  const isFaded = params.opacity !== 1;
  const faded = (base: string): string =>
    [base, isFaded ? "opacity" : ""].filter((part) => part !== "").join(" ");
  switch (kind) {
    case "fade": {
      return "opacity";
    }
    case "blur": {
      return "blur";
    }
    case "scale": {
      return faded("scale");
    }
    case "slide": {
      return params.axis === "x" ? "move-leading opacity" : "move-top opacity";
    }
    case "fly": {
      const x = number(params.x);
      const y = number(params.y);
      if (x === 0 && y === 0) return faded("");
      if (Math.abs(y) >= Math.abs(x))
        return faded(y > 0 ? "move-bottom" : "move-top");
      return faded(x > 0 ? "move-trailing" : "move-leading");
    }
    case "flip": {
      return "";
    }
  }
}

export function motion(
  kind: Kind,
  params: Record<string, unknown> = {},
): { name: string; animation: AnimationOptions } {
  const type = curves.get(params.easing) ?? defaults[kind];
  const duration =
    typeof params.duration === "number"
      ? params.duration
      : kind === "flip"
        ? undefined
        : 400;
  const delay = number(params.delay);
  return {
    name: name(kind, params),
    animation: {
      type,
      ...(duration != null && { duration }),
      ...(delay > 0 && { delay }),
    },
  };
}

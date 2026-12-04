import type { TransitionConfig } from "svelte/transition";
import { cubicOut } from "svelte/easing";

function duration(): number {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 350;
}

export function slide(_node: Element, isMoving = true): TransitionConfig {
  return {
    duration: isMoving ? duration() : 0,
    easing: cubicOut,
    css: (t) => `transform: translateX(${String((1 - t) * 100)}%);`,
  };
}

type Remaining = (seconds: number) => number | null;

const beziers: ReadonlyMap<string, readonly [number, number, number, number]> =
  new Map([
    ["linear", [0, 0, 1, 1]],
    ["easeIn", [0.42, 0, 1, 1]],
    ["easeOut", [0, 0, 0.58, 1]],
    ["easeInOut", [0.42, 0, 0.58, 1]],
  ]);

const springs: ReadonlyMap<string, readonly [number, number]> = new Map([
  ["spring", [0.5, 0]],
  ["bouncy", [0.5, 0.3]],
  ["snappy", [0.5, 0.15]],
  ["interactiveSpring", [0.15, 0.14]],
]);

const settled = 0.001;

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function bezierPoint(a: number, b: number, t: number): number {
  return 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
}

function bezier(
  [x1, y1, x2, y2]: readonly [number, number, number, number],
  duration: number,
): Remaining {
  return (seconds) => {
    if (seconds >= duration) return null;
    const x = Math.max(seconds / duration, 0);
    let low = 0;
    let high = 1;
    for (let step = 0; step < 30; step += 1) {
      const middle = (low + high) / 2;
      if (bezierPoint(x1, x2, middle) < x) low = middle;
      else high = middle;
    }
    return 1 - bezierPoint(y1, y2, (low + high) / 2);
  };
}

function spring(stiffness: number, damping: number, mass: number): Remaining {
  const natural = Math.sqrt(stiffness / mass);
  const ratio = damping / (2 * Math.sqrt(stiffness * mass));
  return (seconds) => {
    const t = Math.max(seconds, 0);
    if (ratio < 1) {
      const damped = natural * Math.sqrt(1 - ratio ** 2);
      const decay = Math.exp(-ratio * natural * t);
      const tilt = (ratio * natural) / damped;
      if (decay * Math.sqrt(1 + tilt ** 2) < settled) return null;
      return decay * (Math.cos(damped * t) + tilt * Math.sin(damped * t));
    }
    if (ratio === 1) {
      const value = Math.exp(-natural * t) * (1 + natural * t);
      return value < settled ? null : value;
    }
    const root = Math.sqrt(ratio ** 2 - 1);
    const fast = -natural * (ratio + root);
    const slow = -natural * (ratio - root);
    const value =
      (fast * Math.exp(slow * t) - slow * Math.exp(fast * t)) / (fast - slow);
    return value < settled ? null : value;
  };
}

function perceptual(duration: number, bounce: number): Remaining {
  const stiffness = ((2 * Math.PI) / duration) ** 2;
  const ratio = bounce < 0 ? 1 / (1 + bounce) : 1 - bounce;
  return spring(stiffness, 2 * ratio * Math.sqrt(stiffness), 1);
}

function physics(options: Readonly<Record<string, unknown>>): Remaining | null {
  const stiffness = finite(options.stiffness);
  const damping = finite(options.damping);
  if (stiffness == null || damping == null || stiffness <= 0 || damping < 0)
    return null;
  const mass = finite(options.mass);
  return spring(stiffness, damping, mass != null && mass > 0 ? mass : 1);
}

function controlPoints(
  value: unknown,
): readonly [number, number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const points = value.map((point) => finite(point));
  const [x1, y1, x2, y2] = points;
  return x1 == null || y1 == null || x2 == null || y2 == null
    ? null
    : [x1, y1, x2, y2];
}

function curveOf(
  kind: string,
  options: Readonly<Record<string, unknown>>,
): Remaining {
  const duration = finite(options.duration);
  const seconds = duration == null ? null : Math.max(duration, 0) / 1000;
  const bounce = finite(options.bounce);
  const bounded = bounce == null ? null : Math.min(Math.max(bounce, -1), 1);
  const named = springs.get(kind);
  if (named != null)
    return (
      physics(options) ??
      perceptual(
        seconds ?? named[0],
        kind === "interactiveSpring"
          ? named[1] + (bounded ?? 0)
          : (bounded ?? named[1]),
      )
    );
  const points =
    kind === "timingCurve"
      ? controlPoints(options.curve)
      : (beziers.get(kind) ?? null);
  if (points != null) return bezier(points, seconds ?? 0.35);
  return seconds == null
    ? perceptual(0.55, 0)
    : bezier([0.42, 0, 0.58, 1], seconds);
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value != null && !Array.isArray(value);
}

export function releaseOf(animation: unknown): Remaining | null {
  if (
    animation == null ||
    animation === false ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return null;
  if (typeof animation === "string") return curveOf(animation, {});
  if (!isRecord(animation)) return curveOf("default", {});
  const kind = typeof animation.type === "string" ? animation.type : "default";
  const curve = curveOf(
    physics(animation) != null && animation.type == null ? "spring" : kind,
    animation,
  );
  const delay = Math.max(finite(animation.delay) ?? 0, 0) / 1000;
  const speed = finite(animation.speed);
  const rate = speed != null && speed > 0 ? speed : 1;
  return (seconds) => (seconds < delay ? 1 : curve((seconds - delay) * rate));
}

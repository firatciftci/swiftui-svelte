export type IconPlatform = "ios" | "android" | "web";

export type Matrix = [number, number, number, number, number, number];

export interface VectorShape {
  d: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
  lineCap: "butt" | "round" | "square";
  lineJoin: "miter" | "round" | "bevel";
  fillRule: "nonzero" | "evenodd";
  opacity: number;
  transform: Matrix;
}

export interface VectorIcon {
  viewBox: [number, number, number, number];
  shapes: Array<VectorShape>;
}

export type ResolvedIcon =
  | { kind: "symbol"; name: string }
  | { kind: "vector"; icon: VectorIcon };

export interface IconSet {
  prefix: string;
  platforms?: ReadonlyArray<IconPlatform>;
  resolve(name: string): ResolvedIcon | undefined;
}

export interface IconsOptions {
  sets: Array<IconSet>;
  default: Partial<Record<IconPlatform, string>>;
  aliases?: Record<string, Partial<Record<string, string>>>;
  include?: Array<string>;
}

declare global {
  interface SvelteNativeIcons {}
}

export type IconName = SvelteNativeIcons extends {
  names: infer Names extends string;
}
  ? Names
  : string;

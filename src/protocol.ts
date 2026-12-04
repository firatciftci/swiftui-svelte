export const protocol = 6;

export const version = "0.0.0";

export const opcodes = {
  root: 0,
  insert: 1,
  move: 2,
  remove: 3,
  attr: 4,
  unattr: 5,
  text: 6,
  name: 7,
  adopt: 8,
} as const;

export function wireName(name: string): string {
  return name.startsWith("ios:") ? name.slice(4).replaceAll("-", "") : name;
}

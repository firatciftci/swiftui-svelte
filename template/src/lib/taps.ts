export function taps(count: number): string {
  return count === 1 ? "Tapped 1 time" : `Tapped ${String(count)} times`;
}

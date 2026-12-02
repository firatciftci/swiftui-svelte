export function move<T>(
  items: Array<T>,
  from: Array<number>,
  to: number,
): void {
  const indices = [...new Set(from)]
    .filter((index) => index >= 0 && index < items.length)
    .toSorted((a, b) => a - b);
  const moving = indices.map((index) => items[index] as T);
  const target = to - indices.filter((index) => index < to).length;
  for (const index of indices.toReversed()) items.splice(index, 1);
  items.splice(Math.min(Math.max(target, 0), items.length), 0, ...moving);
}

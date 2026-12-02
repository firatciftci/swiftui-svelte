export const vectorElements =
  "svg g path rect circle ellipse line polyline polygon title";

export function hasNativeStyle(name: string): boolean {
  return name === "time" || vectorElements.split(" ").includes(name);
}

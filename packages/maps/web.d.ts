import type { WebComponent } from "@sveltenative/core/web";

export type MapsWebOptions = {
  /** The MapLibre style URL that draws the map, or one URL for each `mapstyle`. Without it, a map draws its markers on a plain background. */
  style?: string | { standard?: string; imagery?: string; hybrid?: string };
};

/** The web versions of `mapview` and `mapmarker`, which draw the map with MapLibre GL JS. Pass them to `svelteNativeWeb({ components: maps({ style }) })`. */
export declare function maps(
  options?: MapsWebOptions,
): ReadonlyArray<WebComponent>;

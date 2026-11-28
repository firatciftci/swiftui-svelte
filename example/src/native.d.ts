import type { NativeElement } from "swiftui-svelte/elements";

declare module "svelte/elements" {
  interface SvelteHTMLElements {
    mapview: NativeElement<
      { latitude: number; longitude: number; span?: number; marker?: string },
      { regionchange: { latitude: number; longitude: number } }
    >;
  }
}

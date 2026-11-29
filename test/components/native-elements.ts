import type { NativeElement } from "swiftui-svelte/elements";

declare module "swiftui-svelte/elements" {
  interface NativeElements {
    weathermap: NativeElement<
      { latitude: number; longitude: number },
      { regionchange: { latitude: number; longitude: number } }
    >;
    probe: NativeElement<{ color: string }, { hover: { phase: string } }>;
  }
}

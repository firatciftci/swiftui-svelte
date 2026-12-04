import type { NativeElement } from "@sveltenative/core/elements";

declare module "@sveltenative/core/elements" {
  interface NativeElements {
    weathermap: NativeElement<
      { latitude: number; longitude: number },
      { regionchange: { latitude: number; longitude: number } }
    >;
    probe: NativeElement<{ color: string }, { hover: { phase: string } }>;
    pinboard: NativeElement;
  }
}

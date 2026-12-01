import type { NativeElement } from "@sveltenative/swiftui/elements";

declare module "@sveltenative/swiftui/elements" {
  interface NativeElements {
    weathermap: NativeElement<
      { latitude: number; longitude: number },
      { regionchange: { latitude: number; longitude: number } }
    >;
    probe: NativeElement<{ color: string }, { hover: { phase: string } }>;
    pinboard: NativeElement;
  }
}

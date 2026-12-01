import type { NativeElement, ShapeStyle } from "@sveltenative/swiftui/elements";

/** The part of the world a map shows: its center, and how many degrees of latitude and longitude fit across it. */
export type MapRegion = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

export type MapViewAttributes = {
  /** The latitude of the map's center. Without `latitude` and `longitude`, the map frames its markers. */
  latitude?: number;
  /** The longitude of the map's center. */
  longitude?: number;
  /** How many degrees of latitude and longitude the map shows around its center. Defaults to 0.1. */
  span?: number;
  /** `standard` (the default) draws roads and labels, `imagery` shows satellite imagery, and `hybrid` draws roads and labels over the imagery. */
  mapstyle?: "standard" | "imagery" | "hybrid";
};

export type MapViewEvents = {
  /** Fires when the person stops moving the map, with the region it shows. Setting `latitude`, `longitude`, or `span` to the values it reports doesn't move the map again. */
  regionchange: MapRegion;
};

export type MapMarkerAttributes = {
  /** The latitude of the marker. */
  latitude: number;
  /** The longitude of the marker. */
  longitude: number;
  /** The text under the marker. */
  title?: string;
  /** The SF Symbol in the marker's balloon. Defaults to `mappin`. */
  symbol?: string;
  /** The color of the marker's balloon. Defaults to red. */
  tint?: ShapeStyle;
};

declare module "@sveltenative/swiftui/elements" {
  interface NativeElements {
    /** A MapKit `Map`: shows the region at `latitude` and `longitude`, with the `mapmarker` elements inside it. */
    mapview: NativeElement<MapViewAttributes, MapViewEvents>;
    /** A MapKit `Marker`: a balloon at `latitude` and `longitude` on the `mapview` around it. */
    mapmarker: MapMarkerAttributes;
  }
}

import type { StyleSpecification } from "maplibre-gl";
import type { MapRegion } from "@sveltenative/maps";

export type Coordinate = { latitude: number; longitude: number };

export type MapStyleName = "standard" | "imagery" | "hybrid";

export type MapStyles = string | Partial<Record<MapStyleName, string>>;

export type MapBounds = {
  north: number;
  south: number;
  east: number;
  west: number;
};

const tileSize = 512;
const maxLatitude = (Math.atan(Math.sinh(Math.PI)) * 180) / Math.PI;
const defaultSpan = 0.1;
const maxZoom = 22;

export const blankStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#e8e4dc" },
    },
  ],
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function coordinateOf(
  latitude: unknown,
  longitude: unknown,
): Coordinate | null {
  if (
    !isFiniteNumber(latitude) ||
    !isFiniteNumber(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    return null;
  return { latitude, longitude };
}

export function spanOf(span: unknown): number | null {
  if (span == null) return defaultSpan;
  return isFiniteNumber(span) && span > 0 && span <= 180 ? span : null;
}

export function targetOf(
  latitude: unknown,
  longitude: unknown,
  span: unknown,
): MapRegion | null {
  const center = coordinateOf(latitude, longitude);
  if (center == null) return null;
  const delta = spanOf(span) ?? defaultSpan;
  return { ...center, latitudeDelta: delta, longitudeDelta: delta };
}

function clampLatitude(latitude: number): number {
  return Math.min(Math.max(latitude, -maxLatitude), maxLatitude);
}

function mercatorY(latitude: number): number {
  const radians = (clampLatitude(latitude) * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + radians / 2));
}

export function zoomFor(
  region: MapRegion,
  width: number,
  height: number,
): number {
  const north = mercatorY(region.latitude + region.latitudeDelta / 2);
  const south = mercatorY(region.latitude - region.latitudeDelta / 2);
  const across = Math.log2(
    (Math.max(width, 1) * 360) / (region.longitudeDelta * tileSize),
  );
  const down = Math.log2(
    (Math.max(height, 1) * 2 * Math.PI) /
      (Math.max(north - south, Number.EPSILON) * tileSize),
  );
  return Math.min(Math.max(Math.min(across, down), 0), maxZoom);
}

export function wrapLongitude(longitude: number): number {
  const wrapped = ((((longitude + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 && longitude > 0 ? 180 : wrapped;
}

export function regionOf(center: Coordinate, bounds: MapBounds): MapRegion {
  const across = bounds.east - bounds.west;
  return {
    latitude: center.latitude,
    longitude: wrapLongitude(center.longitude),
    latitudeDelta: bounds.north - bounds.south,
    longitudeDelta: Math.min(across < 0 ? across + 360 : across, 360),
  };
}

export function shouldMove(
  old: MapRegion | null,
  next: MapRegion,
  shown: MapRegion | null,
): boolean {
  if (shown == null) return true;
  const isCenterShown =
    Math.abs(shown.latitude - next.latitude) < 1e-9 &&
    Math.abs(shown.longitude - next.longitude) < 1e-9;
  const isSpanShown =
    old?.latitudeDelta === next.latitudeDelta ||
    Math.abs(shown.latitudeDelta - next.latitudeDelta) < 1e-9;
  return !(isCenterShown && isSpanShown);
}

const styleNames: ReadonlySet<string> = new Set([
  "standard",
  "imagery",
  "hybrid",
]);

function isStyles(value: unknown): value is MapStyles {
  if (typeof value === "string") return value !== "";
  if (typeof value !== "object" || value == null || Array.isArray(value))
    return false;
  return Object.entries(value).every(
    ([name, url]) => styleNames.has(name) && typeof url === "string",
  );
}

export function stylesOf(config: unknown): MapStyles | undefined {
  if (typeof config !== "object" || config == null || !("style" in config))
    return undefined;
  return isStyles(config.style) ? config.style : undefined;
}

export function styleFor(
  styles: MapStyles | undefined,
  name: MapStyleName,
): { url: string | null; warning: string | null } {
  const option = "maps({ style }) from @sveltenative/maps/web";
  if (styles == null)
    return {
      url: null,
      warning: `<mapview> has no map style on the web, so it draws its markers on a plain background. Pass a style URL to ${option}.`,
    };
  const url = typeof styles === "string" ? styles : styles[name];
  if (url != null) return { url, warning: null };
  const fallback = typeof styles === "string" ? styles : styles.standard;
  return {
    url: fallback ?? null,
    warning: `<mapview mapstyle="${name}"> has no style URL on the web, so it shows ${fallback == null ? "a plain background" : "the standard style"}. Add ${name} to ${option}.`,
  };
}

export function markerName(title: unknown, coordinate: Coordinate): string {
  if (typeof title === "string" && title.trim() !== "") return title;
  return `${String(coordinate.latitude)}, ${String(coordinate.longitude)}`;
}

export type MapContext = {
  project: (
    coordinate: Coordinate,
  ) => { x: number; y: number; isVisible: boolean } | null;
  add: (coordinate: Coordinate) => () => void;
  readonly selected: symbol | null;
  select: (id: symbol | null) => void;
};

export const mapKey = Symbol("mapview");

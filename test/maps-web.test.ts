import { compile } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { maps } from "../packages/maps/web.js";
import {
  coordinateOf,
  markerName,
  regionOf,
  shouldMove,
  spanOf,
  styleFor,
  stylesOf,
  targetOf,
  wrapLongitude,
  zoomFor,
} from "../packages/maps/web/map.ts";
import { svelteNativeWebPreprocess } from "../src/dom/preprocess.ts";

describe("map coordinates", () => {
  it("keeps finite coordinates on Earth", () => {
    expect(coordinateOf(41.0082, 28.9784)).toEqual({
      latitude: 41.0082,
      longitude: 28.9784,
    });
    expect(coordinateOf(-90, 180)).toEqual({ latitude: -90, longitude: 180 });
  });

  it("drops coordinates that aren't finite numbers on Earth", () => {
    for (const [latitude, longitude] of [
      [NaN, 10],
      [10, Infinity],
      [90.0001, 0],
      [-120, 0],
      [0, 180.5],
      ["41", 29],
      [null, 29],
      [{ valueOf: () => 41 }, 29],
    ])
      expect(coordinateOf(latitude, longitude)).toBeNull();
  });

  it("defaults a missing span and drops one outside 0 to 180 degrees", () => {
    expect(spanOf(undefined)).toBe(0.1);
    expect(spanOf(2)).toBe(2);
    for (const span of [0, -1, 181, NaN, "2"]) expect(spanOf(span)).toBeNull();
  });

  it("builds the target region only from a valid center", () => {
    expect(targetOf(41, 29, 0.2)).toEqual({
      latitude: 41,
      longitude: 29,
      latitudeDelta: 0.2,
      longitudeDelta: 0.2,
    });
    expect(targetOf(41, 29, NaN)?.latitudeDelta).toBe(0.1);
    expect(targetOf(NaN, 29, 0.2)).toBeNull();
    expect(targetOf(undefined, undefined, 0.2)).toBeNull();
  });

  it("names a marker by its title, or by its coordinate without one", () => {
    expect(markerName("Istanbul", { latitude: 41, longitude: 29 })).toBe(
      "Istanbul",
    );
    expect(markerName("  ", { latitude: 41.5, longitude: -3 })).toBe(
      "41.5, -3",
    );
  });
});

describe("map camera", () => {
  it("fits the region's longitude span across a wide view", () => {
    const zoom = zoomFor(
      { latitude: 0, longitude: 0, latitudeDelta: 1, longitudeDelta: 1 },
      1024,
      2000,
    );
    expect(zoom).toBeCloseTo(Math.log2((1024 * 360) / 512), 6);
  });

  it("fits the region's latitude span in a short view", () => {
    const zoom = zoomFor(
      { latitude: 0, longitude: 0, latitudeDelta: 10, longitudeDelta: 1 },
      2000,
      500,
    );
    const y = (latitude: number): number =>
      Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360));
    expect(zoom).toBeCloseTo(
      Math.log2((500 * 2 * Math.PI) / ((y(5) - y(-5)) * 512)),
      6,
    );
  });

  it("keeps the zoom between 0 and 22", () => {
    expect(
      zoomFor(
        { latitude: 0, longitude: 0, latitudeDelta: 180, longitudeDelta: 180 },
        10,
        10,
      ),
    ).toBe(0);
    expect(
      zoomFor(
        {
          latitude: 0,
          longitude: 0,
          latitudeDelta: 1e-9,
          longitudeDelta: 1e-9,
        },
        1000,
        1000,
      ),
    ).toBe(22);
  });

  it("reads the region from the center and bounds, across the antimeridian too", () => {
    expect(
      regionOf(
        { latitude: 41, longitude: 29 },
        { north: 42, south: 40, east: 30, west: 28 },
      ),
    ).toEqual({
      latitude: 41,
      longitude: 29,
      latitudeDelta: 2,
      longitudeDelta: 2,
    });
    expect(
      regionOf(
        { latitude: 0, longitude: 541 },
        { north: 1, south: -1, east: -179, west: 179 },
      ).longitudeDelta,
    ).toBe(2);
    expect(wrapLongitude(541)).toBe(-179);
    expect(wrapLongitude(180)).toBe(180);
    expect(wrapLongitude(-180)).toBe(-180);
  });

  it("doesn't move again to the region it reported, as on iOS", () => {
    const shown = {
      latitude: 41.2,
      longitude: 29.1,
      latitudeDelta: 0.31,
      longitudeDelta: 0.4,
    };
    const old = {
      latitude: 41,
      longitude: 29,
      latitudeDelta: 0.2,
      longitudeDelta: 0.2,
    };
    expect(
      shouldMove(old, { ...old, latitude: 41.2, longitude: 29.1 }, shown),
    ).toBe(false);
    expect(shouldMove(old, { ...old, latitude: 39.9 }, shown)).toBe(true);
    expect(
      shouldMove(
        old,
        { ...old, latitude: 41.2, longitude: 29.1, latitudeDelta: 1 },
        shown,
      ),
    ).toBe(true);
    expect(shouldMove(null, old, null)).toBe(true);
  });
});

describe("map styles", () => {
  it("uses the configured URL for each mapstyle", () => {
    expect(styleFor("/style.json", "standard")).toEqual({
      url: "/style.json",
      warning: null,
    });
    expect(
      styleFor({ standard: "/s.json", imagery: "/i.json" }, "imagery"),
    ).toEqual({ url: "/i.json", warning: null });
  });

  it("falls back to the standard style, then to a plain background, with a warning", () => {
    const hybrid = styleFor({ standard: "/s.json" }, "hybrid");
    expect(hybrid.url).toBe("/s.json");
    expect(hybrid.warning).toMatch(/mapstyle="hybrid".*standard style/);
    const none = styleFor(undefined, "standard");
    expect(none.url).toBeNull();
    expect(none.warning).toMatch(/plain background.*maps\(\{ style \}\)/);
  });

  it("reads the style URLs from the config that maps() registers", () => {
    expect(stylesOf({ style: "/style.json" })).toBe("/style.json");
    expect(stylesOf({ style: { imagery: "/imagery.json" } })).toEqual({
      imagery: "/imagery.json",
    });
    for (const config of [
      undefined,
      null,
      { style: null },
      { style: "" },
      { style: 3 },
      { style: ["/style.json"] },
      { style: { satellite: "/s.json" } },
      { style: { imagery: 3 } },
    ])
      expect(stylesOf(config)).toBeUndefined();
  });

  it("takes style URLs only from maps() and rejects anything else", () => {
    const [view] = maps({ style: "/style.json" });
    expect(view?.config).toEqual({ style: "/style.json" });
    expect(maps()[0]?.config).toEqual({ style: null });
    expect(() => maps({ style: { satellite: "/s.json" } as never })).toThrow(
      /style\.satellite/,
    );
    expect(() => maps({ style: { imagery: "" } })).toThrow(/style\.imagery/);
    expect(() => maps({ style: 3 as never })).toThrow(TypeError);
  });
});

describe("the web preprocess with the maps components", () => {
  it("keeps the style config out of the markup and lowers only modifiers", async () => {
    const processed = await svelteNativeWebPreprocess({
      components: maps({ style: "/style.json" }),
    }).markup?.({
      content:
        '<mapview latitude={41} longitude={29} span={0.2} height={300} testid="map"><mapmarker title="Istanbul" latitude={41} longitude={29} symbol="mappin" /></mapview>',
      filename: "Test.svelte",
    });
    const code = processed?.code ?? "";
    expect(code).toContain(
      '<SvelteNative_mapview latitude={41} longitude={29} span={0.2} style="height: 300px" testid="map">',
    );
    expect(code).toContain(
      '<SvelteNative_mapmarker title="Istanbul" latitude={41} longitude={29} symbol="mappin" />',
    );
    for (const generate of ["server", "client"] as const)
      expect(() => compile(code, { generate })).not.toThrow();
  });
});

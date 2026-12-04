<script lang="ts">
  import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
  import type { Snippet } from "svelte";
  import { onMount, setContext } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import type { ThisBinding } from "@sveltenative/core/dom/addon";
  import type { NativeElements } from "@sveltenative/core/elements";
  import type { MapRegion } from "@sveltenative/maps";
  import {
    bindThis,
    emit,
    isSet,
    modifiers,
  } from "@sveltenative/core/dom/addon";
  import type {
    Coordinate,
    MapContext,
    MapStyleName,
    MapStyles,
  } from "./map.ts";
  import {
    blankStyle,
    coordinateOf,
    mapKey,
    regionOf,
    shouldMove,
    spanOf,
    styleFor,
    targetOf,
    zoomFor,
  } from "./map.ts";

  const {
    latitude,
    longitude,
    span,
    mapstyle = "standard",
    onregionchange,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    sn_config,
    ...rest
  }: NativeElements["mapview"] & {
    children?: Snippet;
    sn_tag?: string;
    sn_this?: ThisBinding;
    sn_config?: { style: MapStyles | null };
  } = $props();

  let root = $state<HTMLElement>();
  let canvas = $state<HTMLElement>();
  let map = $state.raw<MapLibreMap | null>(null);
  let frame = $state(0);
  let selected = $state<symbol | null>(null);
  let shown: MapRegion | null = null;
  let hasMoved = false;
  const framed = new SvelteSet<Coordinate>();

  const name: MapStyleName = $derived(
    mapstyle === "imagery" || mapstyle === "hybrid" ? mapstyle : "standard",
  );
  const chosen = $derived(styleFor(sn_config?.style ?? undefined, name));
  const target = $derived(targetOf(latitude, longitude, span));

  function project(
    coordinate: Coordinate,
  ): { x: number; y: number; isVisible: boolean } | null {
    void frame;
    if (map == null) return null;
    const point = map.project([coordinate.longitude, coordinate.latitude]);
    const box = map.getContainer();
    return {
      x: point.x,
      y: point.y,
      isVisible:
        point.x >= 0 &&
        point.y >= 0 &&
        point.x <= box.clientWidth &&
        point.y <= box.clientHeight,
    };
  }

  const context: MapContext = {
    project,
    add(coordinate) {
      framed.add(coordinate);
      return () => {
        framed.delete(coordinate);
      };
    },
    get selected() {
      return selected;
    },
    select(id) {
      selected = id;
    },
  };
  setContext(mapKey, context);

  function warn(message: string): void {
    if (import.meta.env.DEV) console.warn(message);
  }

  function absolute(url: string): string {
    return new URL(url, document.baseURI).href;
  }

  function styleSource(url: string | null): string | StyleSpecification {
    return url == null ? structuredClone(blankStyle) : absolute(url);
  }

  function frameMarkers(view: MapLibreMap): void {
    const all = [...framed];
    if (all.length === 0) return;
    let north = -90;
    let south = 90;
    let east = -180;
    let west = 180;
    for (const { latitude: lat, longitude: lng } of all) {
      north = Math.max(north, lat);
      south = Math.min(south, lat);
      east = Math.max(east, lng);
      west = Math.min(west, lng);
    }
    view.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding: 48, maxZoom: 14, animate: false },
    );
  }

  function report(view: MapLibreMap): void {
    const center = view.getCenter();
    const bounds = view.getBounds();
    const region = regionOf(
      { latitude: center.lat, longitude: center.lng },
      {
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest(),
      },
    );
    shown = region;
    emit(root, onregionchange, "regionchange", region);
  }

  onMount(() => {
    let isDisposed = false;
    let created: MapLibreMap | null = null;
    const start = async (): Promise<void> => {
      const [maplibre, worker] = await Promise.all([
        import("maplibre-gl"),
        import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
        import("maplibre-gl/dist/maplibre-gl.css"),
      ]);
      if (isDisposed || canvas == null) return;
      maplibre.setWorkerUrl(absolute(worker.default));
      const box = canvas.getBoundingClientRect();
      const initial = target;
      const view = new maplibre.Map({
        container: canvas,
        style: styleSource(chosen.url),
        center:
          initial == null ? [0, 0] : [initial.longitude, initial.latitude],
        zoom: initial == null ? 1 : zoomFor(initial, box.width, box.height),
        attributionControl: { compact: true },
        fadeDuration: 0,
      });
      created = view;
      view.on("error", (event) => {
        warn(`<mapview>: ${event.error.message}`);
      });
      view.on("movestart", (event) => {
        if ("originalEvent" in event && event.originalEvent != null)
          hasMoved = true;
      });
      view.on("move", () => {
        frame += 1;
      });
      view.on("resize", () => {
        frame += 1;
      });
      view.on("moveend", () => {
        report(view);
      });
      view.once("load", () => {
        if (isDisposed) return;
        map = view;
        if (target == null) frameMarkers(view);
        frame += 1;
        report(view);
      });
    };
    start().catch((error: unknown) => {
      warn(
        `<mapview> couldn't start MapLibre, so it lists its markers instead: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
    return () => {
      isDisposed = true;
      map = null;
      created?.remove();
    };
  });

  let lastTarget: MapRegion | null = null;
  $effect(() => {
    const next = target;
    const view = map;
    const old = lastTarget;
    lastTarget = next;
    if (view == null || next == null || !shouldMove(old, next, shown)) return;
    const box = view.getContainer();
    view.easeTo({
      center: [next.longitude, next.latitude],
      zoom: zoomFor(next, box.clientWidth, box.clientHeight),
    });
  });

  $effect(() => {
    void framed.size;
    const view = map;
    if (view != null && target == null && !hasMoved) frameMarkers(view);
  });

  let lastStyle: string | null = null;
  $effect(() => {
    const view = map;
    const { url } = chosen;
    if (view == null) {
      lastStyle = url;
      return;
    }
    if (url === lastStyle) return;
    lastStyle = url;
    view.setStyle(styleSource(url));
  });

  $effect(() => {
    if (chosen.warning != null) warn(chosen.warning);
  });

  $effect(() => {
    if (latitude == null && longitude == null) return;
    if (coordinateOf(latitude, longitude) == null)
      warn(
        `<mapview> skips latitude ${String(latitude)} and longitude ${String(longitude)}, which aren't a coordinate on Earth, and frames its markers instead.`,
      );
    if (spanOf(span) == null)
      warn(
        `<mapview> skips span ${String(span)}, which isn't between 0 and 180 degrees, and shows 0.1 degrees.`,
      );
  });

  $effect(() => {
    const view = map;
    if (view == null) return;
    const isOff = isSet(disabled);
    for (const handler of [
      view.dragPan,
      view.scrollZoom,
      view.boxZoom,
      view.dragRotate,
      view.keyboard,
      view.doubleClickZoom,
      view.touchZoomRotate,
    ]) {
      if (isOff) handler.disable();
      else handler.enable();
    }
  });

  $effect(() => {
    const view = map;
    if (root == null || view == null || !import.meta.env.DEV) return;
    const list = root.querySelector(":scope > .sn-mapview-markers");
    for (const child of list?.children ?? [])
      if (!child.classList.contains("sn-mapview-marker"))
        warn(
          `<mapview> shows only <mapmarker> elements, so it skips <${child.localName}>.`,
        );
  });
</script>

<div
  bind:this={root}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-mapview", className]}
  {style}
  data-testid={testid}
  data-ready={map == null ? undefined : ""}
  {...modifiers.disabled(disabled)}
>
  <div class="sn-mapview-canvas" bind:this={canvas}></div>
  <ul class="sn-mapview-markers">
    {@render children?.()}
  </ul>
</div>

<style>
  .sn-mapview {
    position: relative;
    display: block;
    align-self: stretch;
    overflow: hidden;
    min-inline-size: 0;
    block-size: 300px;
    background: #e8e4dc;
    color: #1c1c1e;
  }

  .sn-mapview-canvas {
    position: absolute;
    inset: 0;
  }

  .sn-mapview-markers {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 12px;
    list-style: none;
  }

  .sn-mapview[data-ready] > .sn-mapview-markers {
    position: absolute;
    inset: 0;
    display: block;
    padding: 0;
    pointer-events: none;
  }

  .sn-mapview-markers > :global(:not(.sn-mapview-marker)) {
    display: none;
  }
</style>

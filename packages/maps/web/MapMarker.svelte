<script lang="ts">
  import { getContext } from "svelte";
  import type { NativeElements } from "@sveltenative/core/elements";
  import { modifiers } from "@sveltenative/core/dom/addon";
  import type { MapContext } from "./map.ts";
  import { coordinateOf, mapKey, markerName } from "./map.ts";

  const {
    latitude,
    longitude,
    title,
    symbol,
    tint,
  }: NativeElements["mapmarker"] & { sn_tag?: string } = $props();

  const map = getContext<MapContext | undefined>(mapKey);
  const id = Symbol("mapmarker");
  const coordinate = $derived(coordinateOf(latitude, longitude));
  const point = $derived(
    map == null || coordinate == null ? null : map.project(coordinate),
  );
  const isSelected = $derived(map?.selected === id);
  const fill = $derived(
    tint == null ? undefined : modifiers.style(undefined, { background: tint }),
  );
  const label = $derived(typeof title === "string" ? title : "");

  function warn(message: string): void {
    if (import.meta.env.DEV) console.warn(message);
  }

  $effect(() => {
    if (map == null) {
      warn(
        "<mapmarker> only shows inside a <mapview>, so it shows nothing here.",
      );
      return;
    }
    if (coordinate == null) {
      warn(
        `<mapmarker> skips latitude ${String(latitude)} and longitude ${String(longitude)}, which aren't a coordinate on Earth.`,
      );
      return;
    }
    return map.add(coordinate);
  });

  $effect(() => {
    if (tint != null && fill == null)
      warn(
        `<mapmarker> skips tint ${JSON.stringify(tint)}, which isn't a color, and draws in red.`,
      );
  });

  function toggle(): void {
    map?.select(isSelected ? null : id);
  }

  function dismiss(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !isSelected) return;
    event.stopPropagation();
    map?.select(null);
  }
</script>

{#if map != null && coordinate != null}
  <li
    class="sn-mapview-marker"
    data-selected={isSelected ? "" : undefined}
    style:transform={point == null
      ? undefined
      : `translate(${String(point.x)}px, ${String(point.y)}px)`}
    style:visibility={point == null || point.isVisible ? undefined : "hidden"}
  >
    <button
      type="button"
      class="sn-mapview-pin"
      aria-pressed={isSelected}
      onclick={toggle}
      onkeydown={dismiss}
    >
      <span class="sn-mapview-balloon" style={fill} aria-hidden="true">
        {#if symbol != null && symbol !== ""}
          <sn-icon name={symbol}></sn-icon>
        {:else}
          <svg viewBox="0 0 24 24" focusable="false">
            <path
              d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"
              fill="currentColor"
            />
          </svg>
        {/if}
      </span>
      <span class="sn-mapview-title">{markerName(label, coordinate)}</span>
    </button>
  </li>
{/if}

<style>
  .sn-mapview-marker {
    position: relative;
  }

  :global(.sn-mapview[data-ready]) .sn-mapview-marker {
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 0;
    inline-size: 0;
    block-size: 0;
  }

  :global(.sn-mapview[data-ready]) .sn-mapview-marker[data-selected] {
    z-index: 1;
  }

  .sn-mapview-pin {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  :global(.sn-mapview[data-ready]) .sn-mapview-pin {
    position: absolute;
    inset-block-start: -41px;
    inset-inline-start: 0;
    flex-direction: column;
    gap: 2px;
    translate: -50% 0;
    pointer-events: auto;
  }

  .sn-mapview-pin:focus-visible {
    outline: none;
  }

  .sn-mapview-pin:focus-visible .sn-mapview-balloon {
    outline: 3px solid #0a84ff;
    outline-offset: 2px;
  }

  .sn-mapview-balloon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    inline-size: 34px;
    block-size: 34px;
    border: 2px solid #fff;
    border-radius: 50% 50% 50% 0;
    background: light-dark(#ff3b30, #ff453a);
    color: #fff;
    font-size: 16px;
    rotate: -45deg;
    box-shadow: 0 1px 3px rgb(0 0 0 / 35%);
    transition: scale 0.15s;
  }

  .sn-mapview-balloon > :global(*) {
    rotate: 45deg;
    inline-size: 18px;
    block-size: 18px;
  }

  .sn-mapview-pin[aria-pressed="true"] .sn-mapview-balloon {
    scale: 1.25;
  }

  .sn-mapview-title {
    max-inline-size: 12rem;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    text-shadow:
      0 0 2px #fff,
      0 0 2px #fff,
      0 0 3px #fff;
  }

  :global(.sn-mapview[data-ready]) .sn-mapview-title {
    margin-block-start: 8px;
    white-space: nowrap;
  }
</style>

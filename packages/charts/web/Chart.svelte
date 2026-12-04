<script lang="ts">
  import type { Snippet } from "svelte";
  import { onMount, setContext, untrack } from "svelte";
  import type { ThisBinding } from "@sveltenative/core/dom/addon";
  import type { NativeElements } from "@sveltenative/core/elements";
  import {
    bindThis,
    colorOf,
    emit,
    isSet,
    modifiers,
  } from "@sveltenative/core/dom/addon";
  import type { ChartEntry, ChartRegistry, Environment } from "./chart.ts";
  import {
    chartKey,
    layoutChart,
    sectorSelection,
    xSelection,
  } from "./chart.ts";

  let {
    legend,
    xaxis,
    yaxis,
    xlabel,
    ylabel,
    xdomain,
    ydomain,
    colors,
    xselection = $bindable(null),
    sectorselection = $bindable(null),
    onxselectionchange,
    onsectorselectionchange,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
  }: NativeElements["chart"] & {
    children?: Snippet;
    sn_tag?: string;
    sn_this?: ThisBinding;
  } = $props();

  const entries: Array<ChartEntry> = [];
  let snapshot = $state.raw<ReadonlyArray<ChartEntry>>([]);
  let measured = $state<{ width: number; height: number } | null>(null);
  let mounted = $state(false);
  let root = $state<HTMLElement>();

  const registry: ChartRegistry = {
    add(entry) {
      entries.push(entry);
      untrack(() => {
        snapshot = [...entries];
      });
    },
    remove(entry) {
      const index = entries.indexOf(entry);
      if (index !== -1) entries.splice(index, 1);
      untrack(() => {
        snapshot = [...entries];
      });
    },
  };
  setContext(chartKey, registry);

  const environment: Environment = $derived({
    isUtc: !mounted,
    locale: mounted ? undefined : "en-US",
    color: colorOf,
  });

  function follows(a: ChartEntry, b: ChartEntry): number {
    if (a.anchor == null || b.anchor == null) return 0;
    return a.anchor.compareDocumentPosition(b.anchor) &
      Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1;
  }

  const layout = $derived(
    layoutChart(
      snapshot,
      { legend, xaxis, yaxis, xlabel, ylabel, xdomain, ydomain, colors },
      measured ?? { width: 400, height: 200 },
      environment,
    ),
  );

  onMount(() => {
    mounted = true;
  });

  $effect(() => {
    if (!import.meta.env.DEV) return;
    for (const problem of layout.problems) console.warn(problem);
  });

  function track(node: HTMLElement): () => void {
    const observer = new MutationObserver(() => {
      if (entries.some((entry) => entry.anchor?.isConnected !== true)) return;
      const sorted = entries.toSorted(follows);
      if (sorted.every((entry, index) => entry === entries[index])) return;
      entries.splice(0, entries.length, ...sorted);
      snapshot = [...entries];
    });
    observer.observe(node, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  }

  function measure(node: HTMLElement): () => void {
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box == null || box.width <= 0 || box.height <= 0) return;
      measured = { width: box.width, height: box.height };
    });
    observer.observe(node);
    const events = [
      ["pointermove", select],
      ["pointerdown", select],
      ["pointerleave", release],
      ["pointerup", release],
      ["pointercancel", release],
    ] as const;
    for (const [type, listener] of events)
      node.addEventListener(type, listener);
    return () => {
      observer.disconnect();
      for (const [type, listener] of events)
        node.removeEventListener(type, listener);
    };
  }

  function select(event: PointerEvent): void {
    if (isSet(disabled)) return;
    const target = event.currentTarget;
    if (!(target instanceof Element)) return;
    const box = target.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return;
    const scale = Math.min(
      box.width / layout.width,
      box.height / layout.height,
    );
    const x =
      (event.clientX - box.left - (box.width - layout.width * scale) / 2) /
      scale;
    const y =
      (event.clientY - box.top - (box.height - layout.height * scale) / 2) /
      scale;
    if (layout.pie == null) changeX(xSelection(layout, x));
    else changeSector(sectorSelection(layout, [x, y]));
  }

  function release(event: PointerEvent): void {
    if (event.type === "pointerleave" || event.pointerType === "touch") {
      changeX(null);
      changeSector(null);
    }
  }

  function changeX(value: string | number | null): void {
    if (value === xselection) return;
    xselection = value;
    emit(root, onxselectionchange, "xselectionchange", value);
  }

  function changeSector(value: string | null): void {
    if (value === sectorselection) return;
    sectorselection = value;
    emit(root, onsectorselectionchange, "sectorselectionchange", value);
  }
</script>

<div
  bind:this={root}
  {@attach bindThis(sn_this)}
  class={["sn-chart", className]}
  {style}
  data-testid={testid}
  {...modifiers.disabled(disabled)}
>
  <div hidden {@attach track}>{@render children?.()}</div>
  <div
    class="sn-chart-figure"
    data-legend={layout.legendPosition}
    role="img"
    aria-label={layout.summary}
  >
    <div class="sn-chart-plot" {@attach measure}>
      <svg
        viewBox="0 0 {layout.width} {layout.height}"
        width="100%"
        height="100%"
        overflow="visible"
        aria-hidden="true"
        focusable="false"
      >
        {#each layout.grid as d, index (index)}
          <path class="sn-chart-grid" {d} />
        {/each}
        {#each layout.paths as path, index (index)}
          <path
            d={path.d}
            data-mark={path.mark}
            style:fill={path.fill ?? "none"}
            style:stroke={path.stroke ?? "none"}
            stroke-width={path.width}
            stroke-linejoin="round"
            stroke-linecap="round"
            opacity={path.opacity}
          />
        {/each}
        {#each layout.labels as label, index (index)}
          <text
            class="sn-chart-{label.role}"
            x={label.x}
            y={label.y}
            text-anchor={label.anchor}
            dominant-baseline={label.baseline}
            transform={label.rotated
              ? `rotate(-90 ${String(label.x)} ${String(label.y)})`
              : undefined}>{label.text}</text
          >
        {/each}
      </svg>
    </div>
    {#if layout.legend.length > 0}
      <ul class="sn-chart-legend">
        {#each layout.legend as item, index (index)}
          <li>
            <span class="sn-chart-swatch" style:background={item.color}
            ></span>{item.name}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
  <table class="sn-visually-hidden">
    <caption>{layout.summary}</caption>
    <thead>
      <tr>
        {#each layout.table.headers as header, index (index)}
          <th scope="col">{header}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each layout.table.rows as row, index (index)}
        <tr>
          {#each row as cell, column (column)}
            <td>{cell}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .sn-chart {
    position: relative;
    display: flex;
    flex-direction: column;
    align-self: stretch;
    min-inline-size: 0;
    block-size: 200px;
  }

  .sn-chart-figure {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 8px;
    min-block-size: 0;
  }

  .sn-chart-figure[data-legend="top"] {
    flex-direction: column-reverse;
  }

  .sn-chart-figure[data-legend="leading"] {
    flex-direction: row-reverse;
  }

  .sn-chart-figure[data-legend="trailing"] {
    flex-direction: row;
  }

  .sn-chart-plot {
    position: relative;
    flex: 1;
    min-block-size: 0;
    min-inline-size: 0;
    touch-action: pan-y;
  }

  .sn-chart-plot svg {
    position: absolute;
    inset: 0;
    display: block;
  }

  .sn-chart-grid {
    fill: none;
    stroke: var(--sn-separator);
    stroke-width: 1;
  }

  text {
    fill: var(--sn-secondary-label);
    font-size: 11px;
  }

  .sn-chart-annotation {
    font-size: 12px;
  }

  .sn-chart-title {
    font-size: 12px;
  }

  .sn-chart-sector {
    fill: #ffffff;
    font-size: 12px;
    font-weight: 600;
  }

  .sn-chart-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    margin: 0;
    padding: 0;
    list-style: none;
    color: var(--sn-secondary-label);
    font-size: 12px;
  }

  .sn-chart-figure:is([data-legend="leading"], [data-legend="trailing"])
    .sn-chart-legend {
    flex-direction: column;
    justify-content: center;
  }

  .sn-chart-legend li {
    display: flex;
    gap: 4px;
    align-items: center;
  }

  .sn-chart-swatch {
    inline-size: 8px;
    block-size: 8px;
    border-radius: 50%;
  }
</style>

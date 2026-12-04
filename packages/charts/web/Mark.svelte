<script lang="ts">
  import { getContext } from "svelte";
  import { modifiers } from "@sveltenative/core/dom/addon";
  import type { ChartEntry, ChartRegistry } from "./chart.ts";
  import { chartKey } from "./chart.ts";

  const { mark, ...attributes }: Record<string, unknown> & { mark: string } =
    $props();

  const chart = getContext<ChartRegistry | undefined>(chartKey);
  const entry: ChartEntry = {
    get kind() {
      return `${mark}mark`;
    },
    get attributes() {
      return attributes;
    },
    anchor: null,
  };
  chart?.add(entry);

  $effect(() => {
    if (chart != null) return () => chart.remove(entry);
    if (import.meta.env.DEV)
      console.warn(
        `<${entry.kind}> only draws inside a <chart>, so it shows nothing here.`,
      );
  });

  function anchor(node: HTMLElement): () => void {
    entry.anchor = node;
    return () => {
      entry.anchor = null;
    };
  }
</script>

<span hidden {@attach anchor} {...modifiers.forwarded(attributes)}></span>

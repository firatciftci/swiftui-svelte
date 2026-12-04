<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { rowOf, swipeActions } from "../rows.svelte.ts";
  import Passthrough from "./Passthrough.svelte";

  const {
    edge,
    fullswipe,
    children,
    sn_tag,
  }: NativeElements["sn-swipe-actions"] & {
    children?: Snippet;
    sn_tag?: string;
  } = $props();

  const row = rowOf();
  if (row != null)
    onDestroy(
      row.add(
        swipeActions({
          edge: () => edge,
          fullswipe: () => fullswipe,
          children: () => children,
        }),
      ),
    );
</script>

<Passthrough {sn_tag} />

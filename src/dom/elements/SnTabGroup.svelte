<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { setTabGroup } from "../context.svelte.ts";

  const {
    title,
    children,
  }: NativeElements["sn-tab-group"] & { children?: Snippet } = $props();

  setTabGroup({
    get title() {
      return title;
    },
  });
</script>

{@render children?.()}

<script lang="ts">
  import { setContext } from "svelte";
  import type { Entry } from "./client.svelte.ts";
  import type { Screen } from "./types.ts";
  import Layer from "./Layer.svelte";
  import { screenKey } from "./screen.ts";

  const { entry }: { entry: Entry } = $props();

  setContext<Screen>(screenKey, {
    get title() {
      return entry.screen.title;
    },
    set title(value) {
      entry.screen.title = value;
    },
    get subtitle() {
      return entry.screen.subtitle;
    },
    set subtitle(value) {
      entry.screen.subtitle = value;
    },
    get backButtonHidden() {
      return entry.screen.backButtonHidden;
    },
    set backButtonHidden(value) {
      entry.screen.backButtonHidden = value;
    },
  });
</script>

<Layer chain={entry.view.chain} />

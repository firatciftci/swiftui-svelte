<script lang="ts">
  import { untrack } from "svelte";
  import type {
    AnimationOptions,
    Transition,
  } from "@sveltenative/swiftui/elements";
  import type { Entry } from "./state.svelte.ts";
  import { setPresentation, store } from "./state.svelte.ts";

  const {
    entry,
    transition,
    animation,
  }: { entry: Entry; transition: Transition; animation: AnimationOptions } =
    $props();

  setPresentation(untrack(() => entry));
</script>

<div
  class="absolute inset-0 flex flex-col items-center justify-center"
  aria-modal="true"
  {transition}
  {animation}
  ona11yescape={() => {
    if (entry.dismissible) entry.close();
  }}
  onoutroend={() => store.ended(entry)}
>
  {@render entry.content()}
</div>

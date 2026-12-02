<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import Presentation from "./Presentation.svelte";

  let {
    presented = $bindable(true),
    onpresentedchange,
    dismissible,
    children,
  }: NativeElements["fullscreencover"] & {
    presented?: boolean;
    children?: Snippet;
  } = $props();
</script>

<Presentation
  kind="full-screen"
  bind:presented
  {onpresentedchange}
  {dismissible}
  {children}
/>

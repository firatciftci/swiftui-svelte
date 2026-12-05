<script lang="ts">
  import type { Snippet } from "svelte";

  const {
    title,
    message,
    children,
  }: { title: string; message: string; children: Snippet } = $props();
</script>

<div
  class="flex flex-col items-center gap-3 w-fit max-w-80 box-content p-5"
  background="secondarySystemGroupedBackground"
  radius={20}
  shadow={{ radius: 12, y: 4, color: "rgb(0 0 0 / 0.2)" }}
>
  <p font="headline">{title}</p>
  <p font="subheadline" color="secondary" alignment="center">{message}</p>
  {@render children()}
</div>

<script lang="ts">
  import type { Snippet } from "svelte";

  const {
    title,
    message,
    children,
  }: { title: string; message: string; children: Snippet } = $props();
</script>

<vstack
  spacing={12}
  padding={20}
  maxwidth={320}
  background="secondarySystemGroupedBackground"
  radius={20}
  shadow={{ radius: 12, y: 4, color: "rgb(0 0 0 / 0.2)" }}
>
  <txt font="headline">{title}</txt>
  <txt font="subheadline" color="secondary" alignment="center">{message}</txt>
  {@render children()}
</vstack>

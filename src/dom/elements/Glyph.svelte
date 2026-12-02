<script lang="ts">
  const paths = {
    back: "m15 18-6-6 6-6",
    forward: "m9 18 6-6-6-6",
    search: "m21 21-4.34-4.34M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16",
    clear: "M18 6 6 18M6 6l12 12",
    check: "M20 6 9 17l-5-5",
    expand: "m6 9 6 6 6-6",
  } as const;

  const { name }: { name: keyof typeof paths } = $props();
</script>

<svg
  class="sn-glyph"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.25"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  focusable="false"><path d={paths[name]} /></svg
>

<style>
  .sn-glyph {
    inline-size: 1.1em;
    block-size: 1.1em;
    flex: none;
  }
</style>

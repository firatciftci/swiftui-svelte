<script lang="ts">
  const paths = { back: "m15 18-6-6 6-6", forward: "m9 18 6-6-6-6" } as const;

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

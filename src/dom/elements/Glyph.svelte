<script lang="ts">
  const paths = {
    back: "m15 18-6-6 6-6",
    forward: "m9 18 6-6-6-6",
    expand: "m6 9 6 6 6-6",
    minus: "M6 12h12",
    reorder: "M4 8h16M4 12h16M4 16h16",
    share: "M12 2v13m-4-9 4-4 4 4M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8",
    search: "m21 21-4.34-4.34M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16",
    sidebar:
      "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 3v18",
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

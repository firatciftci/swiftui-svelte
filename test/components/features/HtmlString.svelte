<script lang="ts">
  const { html }: { html: string } = $props();
</script>

<div class="flex flex-col items-center gap-0.5 w-fit" testid="html">
  {@html html}
</div>

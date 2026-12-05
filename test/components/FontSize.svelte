<script lang="ts">
  const { initial }: { initial?: number } = $props();
  let size: number | undefined = $state();
</script>

<p font="headline" size={initial}>Created</p>
<div testid="updated" font="headline" {size} onclick={() => (size = 24)}>
  <p>Updated</p>
</div>
<p font="body" size={18} fontname="Georgia">Georgia</p>

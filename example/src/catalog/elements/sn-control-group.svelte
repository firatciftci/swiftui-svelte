<script lang="ts">
  let zoom = $state(100);
</script>

<div class="flex flex-col items-center gap-3 w-full">
  <sn-control-group class="self-stretch" title="Zoom">
    <button onclick={() => (zoom -= 10)}>
      <sn-icon name="sf:minus.magnifyingglass" label="Zoom out" />
    </button>
    <button onclick={() => (zoom += 10)}>
      <sn-icon name="sf:plus.magnifyingglass" label="Zoom in" />
    </button>
  </sn-control-group>
  <p color="secondary">{zoom}%</p>
</div>

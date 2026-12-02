<script lang="ts">
  let zoom = $state(100);
</script>

<vstack spacing={12}>
  <sn-control-group title="Zoom">
    <button onclick={() => (zoom -= 10)}>
      <sn-icon name="sf:minus.magnifyingglass" label="Zoom out" />
    </button>
    <button onclick={() => (zoom += 10)}>
      <sn-icon name="sf:plus.magnifyingglass" label="Zoom in" />
    </button>
  </sn-control-group>
  <txt color="secondary">{zoom}%</txt>
</vstack>

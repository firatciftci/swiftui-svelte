<script lang="ts">
  let added = $state(0);
</script>

<sn-tabs
  variant="sidebarAdaptable"
  defaultplacement="sidebar"
  customizationid="catalog-tab-group"
>
  <sn-tab title="Home" icon="sf:house" value="home" customization="disabled">
    <p>Home</p>
    <p testid="collections-added" color="secondary">Added: {added}</p>
  </sn-tab>
  <sn-tab-group title="Collections">
    <sn-tab title="Favorites" icon="sf:star" value="favorites">
      <p>Favorites</p>
    </sn-tab>
    <sn-tab title="Recent" icon="sf:clock" value="recent">
      <p>Recent</p>
    </sn-tab>
    <sn-tab
      title="Archive"
      icon="sf:archivebox"
      value="archive"
      defaultvisibility="hidden"
    >
      <p>Archive</p>
    </sn-tab>
    <sn-section-actions>
      <button onclick={() => (added += 1)}>
        <sn-label title="New collection" icon="sf:plus"></sn-label>
      </button>
    </sn-section-actions>
  </sn-tab-group>
</sn-tabs>

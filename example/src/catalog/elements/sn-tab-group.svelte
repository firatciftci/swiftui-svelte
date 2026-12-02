<script lang="ts">
  let added = $state(0);
</script>

<sn-tabs
  variant="sidebarAdaptable"
  defaultplacement="sidebar"
  customizationid="catalog-tab-group"
>
  <sn-tab title="Home" symbol="house" value="home" customization="disabled">
    <txt>Home</txt>
    <txt testid="collections-added" color="secondary">Added: {added}</txt>
  </sn-tab>
  <sn-tab-group title="Collections">
    <sn-tab title="Favorites" symbol="star" value="favorites">
      <txt>Favorites</txt>
    </sn-tab>
    <sn-tab title="Recent" symbol="clock" value="recent">
      <txt>Recent</txt>
    </sn-tab>
    <sn-tab
      title="Archive"
      symbol="archivebox"
      value="archive"
      defaultvisibility="hidden"
    >
      <txt>Archive</txt>
    </sn-tab>
    <sn-section-actions>
      <button onclick={() => (added += 1)}>
        <sn-label title="New collection" symbol="plus"></sn-label>
      </button>
    </sn-section-actions>
  </sn-tab-group>
</sn-tabs>

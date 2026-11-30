<script lang="ts">
  let added = $state(0);
</script>

<tabview
  variant="sidebarAdaptable"
  defaultplacement="sidebar"
  customizationid="catalog-tabsection"
>
  <tab title="Home" symbol="house" value="home" customization="disabled">
    <txt>Home</txt>
    <txt testid="collections-added" color="secondary">Added: {added}</txt>
  </tab>
  <tabsection title="Collections">
    <tab title="Favorites" symbol="star" value="favorites">
      <txt>Favorites</txt>
    </tab>
    <tab title="Recent" symbol="clock" value="recent">
      <txt>Recent</txt>
    </tab>
    <tab
      title="Archive"
      symbol="archivebox"
      value="archive"
      defaultvisibility="hidden"
    >
      <txt>Archive</txt>
    </tab>
    <sectionactions>
      <btn onclick={() => (added += 1)}>
        <labelview title="New collection" symbol="plus"></labelview>
      </btn>
    </sectionactions>
  </tabsection>
</tabview>

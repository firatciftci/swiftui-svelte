<script lang="ts">
  let unread = $state(5);
  let hasDrafts = $state(false);
</script>

<sn-tabs>
  {#if hasDrafts}
    <sn-tab title="Drafts" symbol="doc">
      <txt color="secondary">No drafts</txt>
    </sn-tab>
  {/if}
  <sn-tab title="Inbox" symbol="tray" badge={unread}>
    <button variant="bordered" onclick={() => (unread = 0)}
      >Mark all as read</button
    >
  </sn-tab>
  <sn-tab title="Archive" symbol="archivebox">
    <vstack spacing={12}>
      <txt color="secondary">Nothing archived</txt>
      {#if !hasDrafts}
        <button variant="bordered" onclick={() => (hasDrafts = true)}>
          Add a Drafts tab
        </button>
      {/if}
    </vstack>
  </sn-tab>
  <sn-tab title="Search" symbol="magnifyingglass" role="search">
    <txt color="secondary">Search your mail</txt>
  </sn-tab>
</sn-tabs>

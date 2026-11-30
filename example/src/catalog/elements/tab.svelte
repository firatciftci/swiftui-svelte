<script lang="ts">
  let unread = $state(5);
  let hasDrafts = $state(false);
</script>

<tabview>
  {#if hasDrafts}
    <tab title="Drafts" symbol="doc">
      <txt color="secondary">No drafts</txt>
    </tab>
  {/if}
  <tab title="Inbox" symbol="tray" badge={unread}>
    <btn variant="bordered" onclick={() => (unread = 0)}>Mark all as read</btn>
  </tab>
  <tab title="Archive" symbol="archivebox">
    <vstack spacing={12}>
      <txt color="secondary">Nothing archived</txt>
      {#if !hasDrafts}
        <btn variant="bordered" onclick={() => (hasDrafts = true)}>
          Add a Drafts tab
        </btn>
      {/if}
    </vstack>
  </tab>
  <tab title="Search" symbol="magnifyingglass" role="search">
    <txt color="secondary">Search your mail</txt>
  </tab>
</tabview>

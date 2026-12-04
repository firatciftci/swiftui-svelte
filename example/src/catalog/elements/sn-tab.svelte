<script lang="ts">
  let unread = $state(5);
  let hasDrafts = $state(false);
</script>

<sn-tabs>
  {#if hasDrafts}
    <sn-tab title="Drafts" icon="sf:doc">
      <p color="secondary">No drafts</p>
    </sn-tab>
  {/if}
  <sn-tab title="Inbox" icon="sf:tray" badge={unread}>
    <button variant="bordered" onclick={() => (unread = 0)}
      >Mark all as read</button
    >
  </sn-tab>
  <sn-tab title="Archive" icon="lucide:archive">
    <div class="flex flex-col items-center gap-3 w-fit">
      <p color="secondary">Nothing archived</p>
      {#if !hasDrafts}
        <button variant="bordered" onclick={() => (hasDrafts = true)}>
          Add a Drafts tab
        </button>
      {/if}
    </div>
  </sn-tab>
  <sn-tab title="Search" icon="sf:magnifyingglass" role="search">
    <p color="secondary">Search your mail</p>
  </sn-tab>
</sn-tabs>

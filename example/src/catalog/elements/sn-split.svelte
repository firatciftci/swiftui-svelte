<script lang="ts">
  const folders = ["Inbox", "Drafts", "Sent"];
  let folder = $state<string | number | null>("Inbox");
</script>

<sn-split>
  <sn-screen title="Mail">
    <sn-list
      selection={folder}
      onselectionchange={({ detail: tag }) => (folder = tag)}
    >
      {#each folders as name (name)}
        <sn-label tag={name} title={name} icon="sf:folder" />
      {/each}
    </sn-list>
  </sn-screen>
  <sn-screen title={String(folder ?? "Mail")}>
    <p color="secondary">No messages</p>
  </sn-screen>
</sn-split>

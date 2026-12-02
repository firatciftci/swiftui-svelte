<script lang="ts">
  let sort = $state<string | number>("name");
  let action = $state("none yet");
</script>

<vstack spacing={12}>
  <sn-menu title="Options" symbol="ellipsis.circle">
    <button onclick={() => (action = "Duplicate")}>
      <sn-label title="Duplicate" symbol="plus.square.on.square" />
    </button>
    <picker label="Sort by" value={sort} onchange={(value) => (sort = value)}>
      <choice value="name">Name</choice>
      <choice value="date">Date</choice>
    </picker>
    <sn-menu title="More">
      <button onclick={() => (action = "Archive")}>Archive</button>
    </sn-menu>
    <hr />
    <button role="destructive" onclick={() => (action = "Delete")}>
      <sn-label title="Delete" symbol="trash" />
    </button>
  </sn-menu>
  <txt font="caption" color="secondary">Last action: {action}</txt>
</vstack>

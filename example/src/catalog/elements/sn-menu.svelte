<script lang="ts">
  let sort = $state<string | number>("name");
  let action = $state("none yet");
</script>

<vstack spacing={12}>
  <sn-menu title="Options" icon="sf:ellipsis.circle">
    <button onclick={() => (action = "Duplicate")}>
      <sn-label title="Duplicate" icon="sf:plus.square.on.square" />
    </button>
    <label>
      Sort by
      <select
        value={sort}
        onchange={(event) => (sort = event.currentTarget.value)}
      >
        <option value="name">Name</option>
        <option value="date" icon="lucide:calendar">Date</option>
      </select>
    </label>
    <sn-menu title="More">
      <button onclick={() => (action = "Archive")}>Archive</button>
    </sn-menu>
    <hr />
    <button role="destructive" onclick={() => (action = "Delete")}>
      <sn-label title="Delete" icon="sf:trash" />
    </button>
  </sn-menu>
  <p font="caption" color="secondary">Last action: {action}</p>
</vstack>

<script lang="ts">
  let count = $state(0);
</script>

<vstack>
  <txt font="largeTitle" weight="bold">{count}</txt>
  <sn-toolbar>
    <button onclick={() => count++}>
      <sn-icon name="sf:plus" label="Add one" />
    </button>
  </sn-toolbar>
  <sn-toolbar placement="bottom">
    <button onclick={() => (count = 0)}>Reset</button>
  </sn-toolbar>
  <textfield
    placeholder="Toolbar above the keyboard"
    value=""
    oninput={() => {}}
  />
  <sn-toolbar placement="keyboard">
    <spacer />
    <button>Done</button>
  </sn-toolbar>
</vstack>

<script lang="ts">
  let count = $state(0);
</script>

<vstack>
  <p font="largeTitle" weight="bold">{count}</p>
  <sn-toolbar>
    <button onclick={() => count++}>
      <sn-icon name="sf:plus" label="Add one" />
    </button>
  </sn-toolbar>
  <sn-toolbar placement="bottom">
    <button onclick={() => (count = 0)}>Reset</button>
  </sn-toolbar>
  <input
    testid="keyboard-field"
    placeholder="Toolbar above the keyboard"
    value=""
    oninput={() => {}}
  />
  <sn-toolbar placement="keyboard">
    <div class="flex-1"></div>
    <button>Done</button>
  </sn-toolbar>
</vstack>

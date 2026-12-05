<script lang="ts">
  let count = $state(0);
</script>

<div class="flex flex-col items-center gap-0.5 w-full">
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
    class="w-full"
    testid="keyboard-field"
    placeholder="Toolbar above the keyboard"
    value=""
    oninput={() => {}}
  />
  <sn-toolbar placement="keyboard">
    <div class="flex-1"></div>
    <button>Done</button>
  </sn-toolbar>
</div>

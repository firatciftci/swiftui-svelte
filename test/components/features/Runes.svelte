<script lang="ts">
  import { untrack } from "svelte";

  let count = $state(0);
  const history = $state<Array<number>>([]);

  $inspect(count);
  $effect.pre(() => {
    const value = count;
    untrack(() => history.push(value));
  });
</script>

<txt testid="pre">pre {history.join(",")}</txt>
<button testid="add" onclick={() => count++}>Add</button>

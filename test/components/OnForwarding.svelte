<script>
  import { createEventDispatcher } from "svelte";

  const dispatch = createEventDispatcher();
</script>

<button testid="forward" type="button" on:click>forward</button>
<button testid="dispatch" type="button" on:click={() => dispatch("answer", 42)}>
  dispatch
</button>

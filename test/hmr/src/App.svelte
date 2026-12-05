<script lang="ts">
  import { greet } from "greeting";
  import Details from "./Details.svelte";
  import Label from "./Label.svelte";

  let count = $state(0);
  let showsDetails = $state(false);
</script>

<sn-stack>
  <sn-screen testid="home" title="Home">
    <div class="flex flex-col items-center gap-0.5">
      <p testid="greeting">{greet("HMR")}</p>
      <button testid="increment" onclick={() => count++}>Add</button>
      <button testid="details" onclick={() => (showsDetails = true)}
        >Details</button
      >
      <Label {count} />
    </div>
  </sn-screen>
  {#if showsDetails}
    <Details />
  {/if}
</sn-stack>

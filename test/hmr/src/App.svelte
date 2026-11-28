<script lang="ts">
  import { greet } from "greeting";
  import Details from "./Details.svelte";
  import Label from "./Label.svelte";

  let count = $state(0);
  let showsDetails = $state(false);
</script>

<navstack>
  <screen testid="home" title="Home">
    <vstack>
      <txt testid="greeting">{greet("HMR")}</txt>
      <btn testid="increment" onclick={() => count++}>Add</btn>
      <btn testid="details" onclick={() => (showsDetails = true)}>Details</btn>
      <Label {count} />
    </vstack>
  </screen>
  {#if showsDetails}
    <Details />
  {/if}
</navstack>

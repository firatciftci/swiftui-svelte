<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Inspector";

  let isShown = $state(true);
  const events: Array<string> = $state([]);
</script>

<button testid="toggle-inspector" onclick={() => (isShown = !isShown)}
  >Inspector</button
>
<p testid="inspector-events">{events.join(",")}</p>
{#if isShown}
  <sn-inspector
    testid="inspector"
    columnwidth={{ min: 240, ideal: 300 }}
    detents={["medium", "large"]}
    onpresentedchange={(event) => {
      events.push(`presented:${String(event.detail)}`);
      isShown = false;
    }}
  >
    <p testid="inspector-content">PNG image</p>
    <button testid="inspector-button">Rename</button>
  </sn-inspector>
{/if}

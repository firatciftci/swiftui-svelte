<script lang="ts">
  import { pending, refreshSignals } from "./refresh.ts";

  let refreshes = $state(0);
  let shows = $state(true);
</script>

{#if shows}
  <sn-list
    testid="feed"
    onrefresh={() =>
      new Promise<void>((resolve) => {
        pending.push(() => {
          refreshes++;
          resolve();
        });
      })}
  >
    <p>Refreshes {refreshes}</p>
  </sn-list>
{/if}
<scrollview
  testid="quick"
  onrefresh={() => {
    refreshes++;
  }}
/>
<scrollview
  testid="failing"
  onrefresh={async () => {
    throw new Error("offline");
  }}
/>
<scrollview
  testid="throwing"
  onrefresh={() => {
    throw new Error("unreachable");
  }}
/>
<scrollview
  testid="abortable"
  onrefresh={({ detail: signal }) =>
    new Promise<void>((_, reject) => {
      refreshSignals.push(signal);
      signal.addEventListener("abort", () => reject(signal.reason));
    })}
/>
<scrollview testid="plain" />
<button testid="hide" onclick={() => (shows = false)}>Hide</button>
<button
  testid="failing-click"
  onclick={async () => {
    throw new Error("click failed");
  }}>Fail</button
>

<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Server";

  let isOpen = $state(true);
</script>

<p testid="server-state">{isOpen ? "open" : "closed"}</p>
<dialog testid="server-sheet" bind:open={isOpen}>
  <p testid="server-content">Rendered on the server</p>
  <button testid="server-close" onclick={() => (isOpen = false)}>Close</button>
</dialog>
<dialog testid="server-closed">
  <button>Never rendered</button>
</dialog>

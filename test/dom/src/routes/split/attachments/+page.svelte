<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Split Attachments";

  let column = $state<"sidebar" | "content" | "detail">("sidebar");
  let isComposing = $state(false);
  let query = $state("");
</script>

<p testid="attachments-state">{column}</p>
<sn-split testid="split" bind:compactcolumn={column}>
  <sn-screen title="Mailboxes" testid="sidebar">
    <sn-list>
      <sn-link value="inbox" testid="inbox">Inbox</sn-link>
    </sn-list>
  </sn-screen>
  <sn-screen title="Message" testid="detail">
    <p>Lunch on Friday?</p>
    <button testid="compose" onclick={() => (isComposing = true)}
      >Compose</button
    >
  </sn-screen>
  <sn-search bind:value={query} prompt="Search mail" />
  <div testid="badge" style="position: absolute; inset-block-end: 0">
    3 unread
  </div>
  <dialog testid="composer" bind:open={isComposing}>
    <p testid="composer-text">New message</p>
  </dialog>
</sn-split>

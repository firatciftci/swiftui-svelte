<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";
  import { messages } from "../../messages.ts";

  type Visibility = "automatic" | "all" | "doubleColumn" | "detailOnly";
  type Column = "sidebar" | "content" | "detail";

  const screen = useScreen();
  screen.title = "Split";

  const folders = [
    { id: "inbox", title: "Inbox", ids: [1, 2] },
    { id: "archive", title: "Archive", ids: [3] },
  ];

  let folderId = $state<string | null>(null);
  let messageId = $state<number | null>(null);
  let visibility = $state<Visibility>("all");
  let column = $state<Column>("sidebar");
  const events: Array<string> = $state([]);

  const folder = $derived(folders.find((item) => item.id === folderId));
  const message = $derived(messages.find((item) => item.id === messageId));

  function setVisibility(value: string): void {
    visibility = value as Visibility;
  }
</script>

<div class="flex items-center gap-2 w-fit" testid="controls">
  <button testid="set-all" onclick={() => setVisibility("all")}>All</button>
  <button testid="set-double" onclick={() => setVisibility("doubleColumn")}
    >Double</button
  >
  <button testid="set-detail-only" onclick={() => setVisibility("detailOnly")}
    >Detail only</button
  >
  <button testid="set-unknown" onclick={() => setVisibility("sideways")}
    >Sideways</button
  >
  <button testid="set-content" onclick={() => (column = "content")}
    >Content</button
  >
</div>
<p testid="split-state">{visibility} {column}</p>
<p testid="split-events">{events.join(",")}</p>
<sn-split
  testid="split"
  bind:visibility
  bind:compactcolumn={column}
  onvisibilitychange={(event) =>
    events.push(
      `visibility:${event.detail}:${event.currentTarget.getAttribute("data-testid")}`,
    )}
  oncompactcolumnchange={(event) =>
    events.push(
      `column:${event.detail}:${event.currentTarget.getAttribute("data-testid")}`,
    )}
>
  <sn-screen
    title="Folders"
    testid="sidebar"
    columnwidth={{ min: 200, ideal: 240, max: 320 }}
  >
    <sn-list>
      {#each folders as item (item.id)}
        <sn-link
          value={item.id}
          testid="folder-{item.id}"
          onclick={() => {
            folderId = item.id;
            messageId = null;
          }}>{item.title}</sn-link
        >
      {/each}
    </sn-list>
  </sn-screen>
  <sn-screen title={folder?.title ?? "Messages"} testid="content">
    {#if folder == null}
      <sn-empty title="No folder selected" icon="sf:tray" />
    {:else}
      <sn-list>
        {#each folder.ids as id (id)}
          <sn-link
            value={id}
            testid="item-{id}"
            onclick={() => (messageId = id)}
            >{messages.find((item) => item.id === id)?.subject}</sn-link
          >
        {/each}
      </sn-list>
    {/if}
  </sn-screen>
  <sn-screen title={message?.subject ?? "Message"} testid="detail">
    {#if message == null}
      <sn-empty title="No message selected" icon="mail" />
    {:else}
      <p testid="body">{message.body}</p>
    {/if}
  </sn-screen>
</sn-split>

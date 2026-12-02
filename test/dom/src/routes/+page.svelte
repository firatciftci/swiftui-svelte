<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";
  import { messages } from "../messages.ts";

  const screen = useScreen();
  screen.title = "Inbox";

  let query = $state("");
  let order = $state("newest");
  let read: Array<number> = $state([]);
  const needle = $derived(query.trim().toLowerCase());
  const visible = $derived(
    messages
      .filter((message) =>
        `${message.from} ${message.subject}`.toLowerCase().includes(needle),
      )
      .toSorted((a, b) => (order === "newest" ? b.id - a.id : a.id - b.id)),
  );
</script>

<sn-toolbar placement="trailing">
  <sn-menu title="Sort" symbol="arrow.up.arrow.down">
    <button onclick={() => (order = "newest")}>Newest First</button>
    <button onclick={() => (order = "oldest")}>Oldest First</button>
    <hr />
    <button onclick={() => (read = messages.map((message) => message.id))}
      >Mark All as Read</button
    >
  </sn-menu>
</sn-toolbar>
<sn-search bind:value={query} prompt="Search mail"></sn-search>
<sn-list>
  {#each visible as message (message.id)}
    <a href="/messages/{message.id}" testid="message-{message.id}">
      <strong>{message.from}</strong>
      <span>{message.subject}</span>
    </a>
  {/each}
  {#if visible.length === 0}
    <sn-empty variant="search" {query}></sn-empty>
  {/if}
</sn-list>
<p testid="order">Order: {order}</p>
<p testid="read-count">{read.length} read</p>

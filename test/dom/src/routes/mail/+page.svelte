<script lang="ts">
  import { announce } from "@sveltenative/core/app";
  import { useScreen } from "@sveltenative/core/kit";
  import { messages } from "../../messages.ts";

  const screen = useScreen();
  screen.title = "Mail";

  let query = $state("");
  let order = $state("newest");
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
  <sn-menu title="Sort" icon="sf:arrow.up.arrow.down" testid="sort">
    <button onclick={() => (order = "newest")}>Newest First</button>
    <button onclick={() => (order = "oldest")}>Oldest First</button>
    <hr />
    <button onclick={() => announce("All messages marked as read")}
      >Mark All as Read</button
    >
  </sn-menu>
</sn-toolbar>
<sn-search bind:value={query} prompt="Search mail"></sn-search>
<sn-list>
  <sn-section footer="Sorted by date.">
    <header>
      <sn-label title="Messages" icon="sf:envelope.fill" testid="heading" />
    </header>
    {#each visible as message (message.id)}
      <a href="/messages/{message.id}" testid="mail-{message.id}"
        >{message.from}: {message.subject}</a
      >
    {/each}
  </sn-section>
  {#if visible.length === 0}
    <sn-empty variant="search" {query}></sn-empty>
  {/if}
</sn-list>
<p testid="order">Order: {order}</p>

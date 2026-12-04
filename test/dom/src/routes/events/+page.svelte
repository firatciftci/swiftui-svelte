<script lang="ts">
  import type { TableSort } from "@sveltenative/core";
  import { useScreen } from "@sveltenative/core/kit";

  type Entry = {
    where: string;
    name: string;
    type: string;
    isCustom: boolean;
    detail: string;
    isRoot: boolean;
    isCurrent: boolean;
  };

  const screen = useScreen();
  screen.title = "Events";

  const roots: Record<string, HTMLElement | undefined> = $state({});
  const log: Array<Entry> = [];
  let isSearching = $state(true);
  let sort = $state<TableSort | null>(null);
  let column = $state<"sidebar" | "content" | "detail">("sidebar");
  let notes = $state(["Keep", "Trim"]);

  function record(name: string, event: Event, where = "handler"): void {
    log.push({
      where,
      name,
      type: event.type,
      isCustom: event instanceof CustomEvent,
      detail:
        event instanceof CustomEvent ? JSON.stringify(event.detail) : "none",
      isRoot: event.target === roots[name],
      isCurrent: event.currentTarget === roots[name],
    });
  }

  const types = [
    "submit",
    "selectionchange",
    "primaryaction",
    "visibilitychange",
    "sortchange",
    "delete",
    "click",
    "input",
    "change",
  ];

  function observe(where: string): (event: Event) => void {
    return (event) => {
      for (const [name, root] of Object.entries(roots))
        if (event.target instanceof Node && root?.contains(event.target))
          record(name, event, where);
    };
  }

  function listen(element: HTMLElement): () => void {
    const controller = new AbortController();
    const { signal } = controller;
    for (const type of types) {
      element.addEventListener(type, observe("capture"), {
        capture: true,
        signal,
      });
      element.addEventListener(type, observe("ancestor"), { signal });
    }
    for (const type of ["selectionchange", "visibilitychange"]) {
      document.addEventListener(type, observe("document"), { signal });
      addEventListener(type, observe("window"), { signal });
    }
    return () => controller.abort();
  }

  $effect(() => {
    Object.assign(globalThis, { eventLog: log });
  });
</script>

<div testid="ancestor" {@attach listen}>
  {#if isSearching}
    <sn-search
      bind:this={roots.search}
      oninput={(event) => record("search", event)}
      onsubmit={(event) => {
        record("search", event);
        isSearching = false;
      }}
    ></sn-search>
  {/if}
  <sn-tabs
    testid="tabs"
    bind:this={roots.tabs}
    onselectionchange={(event) => {
      record("tabs", event);
      throw new Error("handler failed");
    }}
  >
    <sn-tab value="first" title="First"><p>One</p></sn-tab>
    <sn-tab value="second" title="Second"><p>Two</p></sn-tab>
  </sn-tabs>
  <sn-menu
    title="Actions"
    testid="menu"
    bind:this={roots.menu}
    onprimaryaction={(event) => record("menu", event)}
  >
    <button>Reply</button>
  </sn-menu>
  <sn-split
    testid="split"
    bind:this={roots.split}
    bind:compactcolumn={column}
    onvisibilitychange={(event) => record("split", event)}
  >
    <sn-screen title="One" testid="sidebar"><p>Side</p></sn-screen>
    <sn-screen title="Two" testid="content"><p>Content</p></sn-screen>
    <sn-screen title="Three" testid="detail"><p>Detail</p></sn-screen>
  </sn-split>
  <sn-table
    testid="table"
    bind:this={roots.table}
    bind:sort
    onsortchange={(event) => record("table", event)}
  >
    <sn-table-column id="name" title="Name" />
    <sn-table-row tag="a"><span>A</span></sn-table-row>
    <sn-table-row tag="b"><span>B</span></sn-table-row>
  </sn-table>
  <sn-link
    testid="link"
    bind:this={roots.link}
    onclick={(event) => record("link", event)}>Open</sn-link
  >
  <sn-date-picker
    testid="picker"
    bind:this={roots.picker}
    onchange={(event) => record("picker", event)}
  >
    <p>Pick a day</p>
  </sn-date-picker>
  <sn-list
    testid="notes"
    bind:this={roots.list}
    ondelete={(event) => {
      record("list", event);
      notes = notes.filter((_, index) => !event.detail.includes(index));
    }}
  >
    {#each notes as note (note)}
      <p testid="note-{note}">{note}</p>
    {/each}
  </sn-list>
</div>

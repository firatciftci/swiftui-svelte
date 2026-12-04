<script lang="ts">
  import { events } from "./events.ts";

  const types = [
    "click",
    "input",
    "submit",
    "change",
    "selectionchange",
    "visibilitychange",
  ];

  function observe(node: HTMLElement): () => void {
    const controller = new AbortController();
    const { signal } = controller;
    for (const type of types) {
      node.addEventListener(
        type,
        (event) => events.push(`capture ${event.type} ${event.bubbles}`),
        { capture: true, signal },
      );
      node.addEventListener(
        type,
        (event) => events.push(`bubble ${event.type}`),
        { signal },
      );
    }
    return () => controller.abort();
  }

  const handle = (event: Event): void => {
    events.push(`handler ${event.type}`);
  };
</script>

<div testid="around" {@attach observe}>
  <sn-link onclick={handle}>Open</sn-link>
  <sn-search oninput={handle} onsubmit={handle}></sn-search>
  <sn-date-picker onchange={handle}></sn-date-picker>
  <sn-tabs onselectionchange={handle}></sn-tabs>
  <sn-split onvisibilitychange={handle}></sn-split>
</div>

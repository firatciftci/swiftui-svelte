<script lang="ts">
  import { dropped, seen } from "./events.ts";

  const record = (event: Event): void => {
    seen.push(event);
  };
</script>

<vstack testid="outer">
  <vstack testid="tapped" onclick={record}>
    <sn-stack testid="stack" onpop={record}>
      <div class="overflow-y-auto" testid="scroller" onscroll={record}></div>
    </sn-stack>
    <ios:glass-effect testid="glass" onresize={record}></ios:glass-effect>
  </vstack>
</vstack>
<form testid="focus-box" onfocusin={record}>
  <button testid="plain" type="button">Plain</button>
</form>
<input testid="own" name="own" onfocusin={record} />
<a testid="link" href="https://example.com" onclick={record}>Example</a>
<div testid="hover-card" onpointermove={record}>
  <p
    testid="hover-word"
    onpointerenter={record}
    onpointermove={record}
    onpointerleave={record}
  >
    Hover
  </p>
</div>
<div
  testid="drag-card"
  onpointerdown={record}
  onpointerup={record}
  onpointercancel={record}
>
  <p
    testid="drag-knob"
    onpointerdown={record}
    onpointermove={record}
    onpointerup={record}
  >
    Knob
  </p>
</div>
<p
  testid="drag-source"
  draggable="true"
  ondragstart={(event) => {
    event.dataTransfer?.setData("text", "Apple");
    event.dataTransfer?.setData("application/json", '{"id":1}');
  }}
>
  Apple
</p>
<div
  testid="drop-zone"
  ondragenter={record}
  ondragover={record}
  ondragleave={record}
  ondrop={(event) => {
    record(event);
    dropped.push(
      event.dataTransfer?.getData("text/plain") ?? "",
      String(event.dataTransfer?.items.length),
    );
  }}
>
  Zone
</div>
<div testid="card" onclick={record}>
  <p testid="word" ios:tap-count={2} onclick={record}>Word</p>
  <button testid="action" type="button" onclick={record}>Action</button>
</div>
<a
  testid="kept"
  href="https://example.com/kept"
  onclick={(event) => {
    event.preventDefault();
    record(event);
  }}>Kept</a
>

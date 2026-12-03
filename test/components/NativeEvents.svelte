<script lang="ts">
  import { seen } from "./events.ts";

  const record = (event: Event): void => {
    seen.push(event);
  };
</script>

<vstack testid="outer">
  <vstack testid="tapped" onclick={record} onappear={record}>
    <sn-stack testid="stack" onpop={record}>
      <scrollview testid="scroller" onscroll={record}></scrollview>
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
<div testid="drag-card" onpointerdown={record} onpointerup={record}>
  <p
    testid="drag-knob"
    onpointerdown={record}
    onpointermove={record}
    onpointerup={record}
  >
    Knob
  </p>
</div>
<div testid="card" onclick={record}>
  <p testid="word" tapcount={2} onclick={record}>Word</p>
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

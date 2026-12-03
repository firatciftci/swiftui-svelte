<script lang="ts">
  import { seen } from "./events.ts";

  const record = (event: Event): void => {
    seen.push(event);
  };
</script>

<vstack testid="outer">
  <vstack testid="tapped" ontap={record} onappear={record}>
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
<a
  testid="kept"
  href="https://example.com/kept"
  onclick={(event) => {
    event.preventDefault();
    record(event);
  }}>Kept</a
>

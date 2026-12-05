<script lang="ts">
  let text = $state("");
  const locked = false;
  let free = $state(false);
  const rejected = "";
</script>

<input
  testid="limited"
  value={text}
  oninput={(event) => (text = event.currentTarget.value.slice(0, 5))}
/>
<input testid="uncontrolled" oninput={() => {}} />
<input
  testid="throwing"
  value={rejected}
  oninput={() => {
    throw new Error("rejected input");
  }}
/>
<input testid="bare" value={rejected} />
<input testid="draft" value="draft" />
<input testid="default" type="checkbox" checked />
<label
  ><input
    type="checkbox"
    testid="locked"
    checked={locked}
    onchange={() => {}}
  /></label
>
<label
  ><input
    type="checkbox"
    testid="free"
    checked={free}
    onchange={(event) => (free = event.currentTarget.checked)}
  /></label
>
<sn-tabs testid="pinned" selection="first" onselectionchange={() => {}}>
  <sn-tab title="First" value="first" />
  <sn-tab title="Second" value="second" />
</sn-tabs>
<sn-split
  testid="split"
  visibility="all"
  onvisibilitychange={() => {}}
  compactcolumn="sidebar"
  oncompactcolumnchange={() => {}}
>
  <sn-screen title="Sidebar" />
  <sn-screen title="Detail" />
</sn-split>
<div class="flex flex-col items-center gap-0.5 w-fit">
  <sn-search
    value="fixed"
    oninput={() => {}}
    presented={false}
    onpresentedchange={() => {}}
    tokens={["Fruit"]}
    ontokenschange={() => {}}
    scopes={["all", "recent"]}
    scope="all"
    onscopechange={() => {}}
  />
</div>

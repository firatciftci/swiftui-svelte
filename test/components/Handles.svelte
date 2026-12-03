<script lang="ts">
  import {
    dialog,
    dialogEvents,
    fields,
    formEvents,
    handles,
    nodes,
  } from "./handle-state.svelte.ts";
  import { state } from "./state.svelte.ts";
</script>

<sn-list testid="list" bind:this={handles.list}>
  {#each state.items as item (item)}
    <p testid={`item-${item}`}>{item}</p>
  {/each}
</sn-list>
{#if state.show}
  <input
    testid="field"
    value="ada"
    bind:this={handles.field}
    {@attach (node: unknown) => {
      nodes.field = node;
    }}
  />
{/if}
<dialog
  testid="dialog"
  bind:this={handles.dialog}
  bind:open={dialog.isOpen}
  confirmdismiss={dialog.confirms}
  ontoggle={(event) => dialogEvents.push(`toggle ${event.newState}`)}
  oncancel={(event) => {
    dialogEvents.push("cancel");
    event.preventDefault();
  }}
  onclose={(event) =>
    dialogEvents.push(`close ${event.currentTarget.returnValue}`)}
>
  <p>Dialog</p>
</dialog>
<form
  testid="form"
  bind:this={handles.form}
  onsubmit={(event) => {
    event.preventDefault();
    formEvents.push(`submit ${event.submitter?.id ?? "none"}`);
  }}
  onreset={() => formEvents.push("reset")}
>
  <input
    testid="email"
    name="email"
    type="email"
    required
    value={fields.email}
    oninvalid={() => formEvents.push("invalid")}
  />
  <button testid="send" id="send" type="submit" bind:this={handles.send}>
    Send
  </button>
</form>

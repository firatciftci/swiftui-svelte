<script lang="ts">
  import type { Attachment } from "svelte/attachments";
  import { on } from "svelte/events";
  import { events, seen } from "./events.ts";

  let name = $state("");
  let agreed = $state(false);
  let bound = $state("");
  let echoed = $state("");
  let submitted = $state("");

  const capture: Attachment = (node) =>
    on(node, "click", (event) => events.push(`capture ${event.eventPhase}`), {
      capture: true,
    });
  const bubble: Attachment = (node) =>
    on(node, "click", (event) =>
      events.push(`box ${event.eventPhase} ${(event.target as Element).id}`),
    );
  const second: Attachment = (node) =>
    on(node, "click", () => events.push("stopper second"));
</script>

<form
  testid="form"
  onsubmit={(event) => {
    event.preventDefault();
    seen.push(event);
    submitted = String(event.currentTarget.elements.namedItem("name")?.value);
    events.push(`submit ${event.defaultPrevented}`);
  }}
  oninput={(event) =>
    events.push(`form input ${event.target.localName} ${event.eventPhase}`)}
>
  <div testid="box" {@attach capture} {@attach bubble}>
    <button
      testid="inner"
      id="inner"
      type="button"
      onclick={(event) => {
        seen.push(event);
        events.push(`inner ${event.eventPhase}`);
      }}>Tap</button
    >
    <button
      testid="stopper"
      id="stopper"
      type="button"
      onclick={(event) => {
        event.stopImmediatePropagation();
        events.push("stopper");
      }}
      {@attach second}>Stop</button
    >
  </div>
  <input
    testid="name"
    name="name"
    value={name}
    oninput={(event) => {
      seen.push(event);
      name = event.currentTarget.value.toUpperCase();
    }}
    onfocusin={(event) => events.push(`focusin ${event.constructor.name}`)}
  />
  <input
    testid="agree"
    type="checkbox"
    checked={agreed}
    onchange={(event) => (agreed = event.currentTarget.checked)}
  />
  <input
    testid="bound"
    bind:value={bound}
    oninput={(event) => {
      event.stopPropagation();
      echoed = event.currentTarget.value;
    }}
  />
  <a
    testid="link"
    href="https://example.com"
    onclick={(event) => event.preventDefault()}>Go</a
  >
</form>
<input
  testid="keys"
  keys={["right"]}
  onkeypress={(event) => {
    seen.push(event);
    events.push(`key ${event.key} ${event.shiftKey}`);
  }}
/>
<sn-search oninput={(text) => events.push(`search ${typeof text}`)}></sn-search>
<p testid="state">{name}|{agreed}|{bound}|{echoed}|{submitted}</p>

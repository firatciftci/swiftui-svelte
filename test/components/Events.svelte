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
  const halt: Attachment = (node) =>
    on(
      node,
      "click",
      (event) => {
        events.push("halt");
        event.stopPropagation();
      },
      { capture: true },
    );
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
    <button
      testid="halted"
      type="button"
      onclick={() => events.push("halted")}
      {@attach halt}>Halt</button
    >
    <button
      testid="self"
      type="button"
      onclick={function (this: unknown, event) {
        events.push(`this ${this === event.currentTarget}`);
      }}>Self</button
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
<input
  testid="digits"
  onkeypress={(event) => {
    if (/\d/.test(event.key)) event.preventDefault();
  }}
/>
<sn-search oninput={({ detail: text }) => events.push(`search ${typeof text}`)}
></sn-search>
<p testid="state">{name}|{agreed}|{bound}|{echoed}|{submitted}</p>

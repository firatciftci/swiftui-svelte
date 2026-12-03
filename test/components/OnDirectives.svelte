<script lang="ts">
  import { handles, log } from "./on.ts";
  import OnForwarding from "./OnForwarding.svelte";
  import OnRunes from "./OnRunes.svelte";

  const container: string = "div";

  function self(this: EventTarget | null, event: Event): void {
    log.push(["this", this === event.currentTarget, event.isTrusted]);
  }
</script>

<svelte:element
  this={container}
  testid="outer"
  on:click={() => log.push("outer")}
>
  <button testid="plain" type="button">plain</button>
  <button
    testid="stop"
    type="button"
    on:click|stopPropagation={() => log.push("stop")}>stop</button
  >
</svelte:element>
<button
  testid="modifiers"
  type="button"
  on:click|once|preventDefault={(event) =>
    log.push(["once", event.defaultPrevented])}
  on:click|stopImmediatePropagation={() => log.push("second")}
  on:click={() => log.push("third")}>modifiers</button
>
<button testid="this" type="button" on:click={self}>this</button>
<button
  testid="trusted"
  type="button"
  on:click={(event) => {
    if (event.currentTarget != null)
      handles.set("trusted", event.currentTarget);
  }}
  on:click|trusted|self={() => log.push("trusted")}>trusted</button
>
<OnForwarding
  on:click={function (this: EventTarget | null, event: Event) {
    log.push(["forwarded", event.type, this === event.currentTarget]);
  }}
  on:answer|once={(event: CustomEvent<number>) =>
    log.push(["answer", event.detail])}
/>
<OnRunes
  onclick={() => log.push("attribute")}
  on:click={() => log.push("directive")}
/>

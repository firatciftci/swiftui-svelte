<script lang="ts">
  import type { Attachment } from "svelte/attachments";
  import { on } from "svelte/events";
  import { activated, controls } from "./activation.ts";

  let isAgreed = $state(false);
  let size = $state("s");

  const clicked =
    (label: string, isVetoed = false): Attachment<HTMLElement> =>
    (node) =>
      on(node, "click", (event) => {
        if (isVetoed || activated.includes("keep")) event.preventDefault();
        const { checked } = event.currentTarget as HTMLInputElement;
        activated.push(
          label === "agree" ? `click ${checked}` : `click ${label}`,
        );
      });
</script>

<form
  onsubmit={(event) => {
    event.preventDefault();
    activated.push(`submit ${event.submitter?.id ?? "none"}`);
  }}
  onreset={() => activated.push("reset")}
>
  <input
    type="checkbox"
    bind:this={controls.agree}
    bind:checked={isAgreed}
    {@attach clicked("agree")}
    oninput={(event) => activated.push(`input ${event.currentTarget.checked}`)}
    onchange={() => activated.push(`change ${isAgreed}`)}
  />
  <input
    type="radio"
    name="size"
    value="s"
    bind:this={controls.small}
    bind:group={size}
  />
  <input
    type="radio"
    name="size"
    value="m"
    bind:this={controls.medium}
    bind:group={size}
    {@attach clicked("medium")}
    onchange={() => activated.push(`change ${size}`)}
  />
  <input
    type="checkbox"
    bind:this={controls.vetoed}
    {@attach clicked("vetoed", true)}
  />
  <button id="send" type="submit" bind:this={controls.send}>Send</button>
  <button
    id="clear"
    type="reset"
    bind:this={controls.clear}
    {@attach clicked("clear")}>Clear</button
  >
</form>

<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Share";

  const notes = new File(["Buy milk"], "Notes.txt", { type: "text/plain" });
  let link = $state("https://svelte.dev/");
  let locked = $state(false);
  let element: HTMLElement | undefined = $state();

  $effect(() => {
    Object.assign(globalThis, { shareElement: element });
  });
</script>

<div class="flex flex-col items-start gap-3 w-fit">
  <sn-share
    testid="share-link"
    item={link}
    subject="Svelte"
    message="Have a look at Svelte."
    disabled={locked}
    bind:this={element}
  />
  <sn-share testid="share-text" item="Buy milk" title="Share the list" />
  <sn-share testid="share-file" item={notes} message="The notes">
    <span>Send the notes</span>
  </sn-share>
  <sn-share
    testid="share-all"
    item={[notes, "https://svelte.dev/", "Call Sam", "https://kit.svelte.dev/"]}
  />
  <sn-share testid="share-hostile" item=" JavaScript:alert(1)" />
  <sn-share
    testid="share-hostile-mixed"
    item={["java\tscript:alert(1)", "data:text/html,<b>x</b>", "Hello"]}
  />
  <button testid="change-link" onclick={() => (link = "javascript:alert(2)")}
    >Change link</button
  >
  <button testid="lock" onclick={() => (locked = !locked)}>Lock</button>
</div>

<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Dialogs";

  let sheet = $state(false);
  let inner = $state(false);
  let alert = $state(false);
  let handled: HTMLDialogElement | undefined = $state();
  let handledOpen = $state(false);
  let draft = $state(false);
  let isDirty = $state(false);
  let asking = $state(false);
  let cover = $state(false);
  let popover = $state(false);
  let choosing = $state(false);
  let hostile = $state(false);
  let behind = $state(false);
  let clicks = $state(0);
  let nested = $state(false);
  let doomed = $state(false);
  let isDoomedShown = $state(true);
  let pinned = $state(false);
  const log: Array<string> = $state([]);
  const hostileDetents = [
    { points: "300px; background: red" },
    { fraction: 2 },
    "huge",
    { points: 200 },
  ] as unknown as Array<"large">;
  const hostileRadius = "4px; color: red" as unknown as number;
  const hostileBackground = "red; display: none" as unknown as "clear";

  $effect(() => {
    Object.assign(globalThis, {
      dialogs: {
        setSheet: (value: boolean) => (sheet = value),
        setDirty: (value: boolean) => (isDirty = value),
      },
    });
  });
</script>

<p testid="log">{log.join(",")}</p>
<p testid="state">
  {sheet ? "sheet" : "-"}
  {handledOpen ? "handled" : "-"}
  {draft ? "draft" : "-"}
  {popover ? "popover" : "-"}
  {clicks}
</p>
<button testid="open-sheet" onclick={() => (sheet = true)}>Open sheet</button>
<button testid="show-modal" onclick={() => handled?.showModal()}
  >Show handled</button
>
<button testid="open-draft" onclick={() => (draft = true)}>Write</button>
<button testid="open-cover" onclick={() => (cover = true)}>Cover</button>
<button testid="open-popover" onclick={() => (popover = true)}>
  What's new?
  <dialog
    testid="popover"
    presentation="popover"
    arrowedge="top"
    bind:open={popover}
    onclose={() => log.push("popover:close")}
  >
    <p padding width={240}>Popovers point at their button.</p>
  </dialog>
</button>
<button testid="open-actions" onclick={() => (choosing = true)}>
  Change the photo
  <dialog
    testid="actions"
    role="alertdialog"
    presentation="sheet"
    bind:open={choosing}
  >
    <h2>Change the photo</h2>
    <button testid="take" onclick={() => log.push("take")}>Take a photo</button>
    <!-- svelte-ignore a11y_unknown_role -->
    <button role="cancel" testid="actions-cancel">Cancel</button>
  </dialog>
</button>
<form
  onsubmit={(event) => {
    event.preventDefault();
    log.push("submit");
  }}
>
  <button testid="open-nested" onclick={() => (nested = !nested)}>
    Details
    <dialog testid="nested" presentation="popover" bind:open={nested}>
      <p testid="nested-text" padding width={240}>Nested in its button.</p>
      <button
        testid="nested-count"
        type="button"
        onclick={() => log.push("count")}>Count</button
      >
    </dialog>
  </button>
</form>
<button testid="open-doomed" onclick={() => (doomed = true)}>Doomed</button>
<button testid="open-pinned" onclick={() => (pinned = true)}>Pinned</button>
<button testid="open-hostile" onclick={() => (hostile = true)}>Hostile</button>
<button testid="open-behind" onclick={() => (behind = true)}>Behind</button>
<button testid="tally" onclick={() => (clicks += 1)}>Count</button>

<dialog
  testid="sheet"
  bind:open={sheet}
  detents={["medium", "large"]}
  oncancel={() => log.push("sheet:cancel")}
  onclose={() => log.push("sheet:close")}
>
  <h2>A sheet</h2>
  <div testid="sheet-hold">
    <p>Hold for options</p>
    <sn-context-menu>
      <button testid="sheet-copy">Copy</button>
    </sn-context-menu>
  </div>
  <button testid="sheet-first">First</button>
  <button testid="open-inner" onclick={() => (inner = true)}>Inner</button>
  <button testid="open-alert" onclick={() => (alert = true)}>Alert</button>
  <button testid="sheet-done" onclick={() => (sheet = false)}>Done</button>
  <dialog
    testid="inner"
    bind:open={inner}
    onclose={() => log.push("inner:close")}
  >
    <button testid="inner-done" onclick={() => (inner = false)}>Done</button>
  </dialog>
  <dialog
    testid="alert"
    role="alertdialog"
    bind:open={alert}
    onclose={() => log.push("alert:close")}
  >
    <h2>Delete the draft?</h2>
    <p>This can't be undone.</p>
    <!-- svelte-ignore a11y_unknown_role -->
    <button role="cancel" testid="alert-cancel">Cancel</button>
    <!-- svelte-ignore a11y_unknown_role -->
    <button
      role="destructive"
      testid="alert-delete"
      onclick={() => log.push("delete")}>Delete</button
    >
  </dialog>
</dialog>

<dialog
  testid="handled"
  bind:this={handled}
  bind:open={handledOpen}
  onclose={() => log.push(`handled:close:${handled?.returnValue ?? ""}`)}
>
  <button testid="handled-first">First</button>
  <button testid="handled-close" onclick={() => handled?.close("done")}
    >Close</button
  >
</dialog>

<dialog
  testid="draft"
  bind:open={draft}
  confirmdismiss={isDirty}
  oncancel={(event) => {
    log.push(`draft:cancel:${String(event.cancelable)}`);
    if (!isDirty) return;
    event.preventDefault();
    asking = true;
  }}
  onclose={() => log.push("draft:close")}
>
  <button testid="dirty" onclick={() => (isDirty = !isDirty)}
    >{isDirty ? "Dirty" : "Clean"}</button
  >
  <dialog
    testid="asking"
    role="alertdialog"
    presentation="sheet"
    bind:open={asking}
  >
    <h2>Discard this note?</h2>
    <!-- svelte-ignore a11y_unknown_role -->
    <button
      role="destructive"
      testid="discard"
      onclick={() => {
        isDirty = false;
        draft = false;
      }}>Discard</button
    >
    <!-- svelte-ignore a11y_unknown_role -->
    <button role="cancel" testid="keep">Keep Editing</button>
  </dialog>
</dialog>

<dialog
  testid="cover"
  presentation="full-screen"
  closedby="none"
  bind:open={cover}
>
  <button testid="cover-close" onclick={() => (cover = false)}>Close</button>
</dialog>

<dialog
  testid="hostile"
  bind:open={hostile}
  detents={hostileDetents}
  cornerradius={hostileRadius}
  presentationbackground={hostileBackground}
>
  <p>Hostile</p>
</dialog>

<dialog
  testid="behind"
  bind:open={behind}
  backgroundinteraction
  detents={[{ fraction: 0.25 }]}
>
  <button testid="behind-close" onclick={() => (behind = false)}>Close</button>
</dialog>

{#if isDoomedShown}
  <dialog testid="doomed" bind:open={doomed}>
    <button testid="doomed-remove" onclick={() => (isDoomedShown = false)}
      >Remove</button
    >
  </dialog>
{/if}

<dialog testid="pinned" closedby="none" bind:open={pinned}>
  <div
    testid="pinned-remember"
    {@attach (node) => {
      node.attachShadow({ mode: "open" }).innerHTML =
        '<label><input type="checkbox"> Remember me</label>';
    }}
  ></div>
  <button testid="pinned-close" onclick={() => (pinned = false)}>Close</button>
</dialog>

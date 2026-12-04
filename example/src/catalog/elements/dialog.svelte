<script lang="ts">
  let sheet = $state(false);
  let cover = $state(false);
  let popover = $state(false);
  let clearing = $state(false);
  let cleared = $state(false);
  let renaming = $state(false);
  let album = $state("Lisbon");
  let draft = $state("");
  let choosing = $state(false);
  let source = $state("nothing yet");
  let writing = $state(false);
  let note = $state("Buy milk");
  let asking = $state(false);
  let outcome = $state("none");
</script>

<div class="flex flex-col items-center gap-3 w-fit">
  <button variant="bordered" onclick={() => (sheet = true)}>
    Show the sheet
  </button>
  <button variant="bordered" onclick={() => (cover = true)}>
    Show the cover
  </button>
  <button variant="bordered" onclick={() => (popover = true)}>
    What's new?
    <dialog
      bind:open={popover}
      presentation="popover"
      adaptation="popover"
      arrowedge="top"
    >
      <p padding width={240}>Popovers point at the button that opens them.</p>
    </dialog>
  </button>
  <button
    variant="bordered"
    role="destructive"
    onclick={() => (clearing = true)}
  >
    Clear history
  </button>
  {#if cleared}
    <p color="secondary">History cleared</p>
  {/if}
  <button
    variant="bordered"
    onclick={() => {
      draft = album;
      renaming = true;
    }}
  >
    Rename album
  </button>
  <p color="secondary" testid="album-name">Album: {album}</p>
  <button variant="bordered" onclick={() => (choosing = true)}>
    Change the photo
    <dialog bind:open={choosing} role="alertdialog" presentation="sheet">
      <h2>Change the photo</h2>
      <button onclick={() => (source = "the camera")}>Take a photo</button>
      <button onclick={() => (source = "the library")}>
        Choose from the library
      </button>
      <button role="cancel">Cancel</button>
    </dialog>
  </button>
  <p color="secondary">Picked {source}</p>
  <button variant="bordered" onclick={() => (writing = true)}>
    Write a note
  </button>
  <p testid="draft-outcome" color="secondary">{outcome}</p>
</div>

<dialog
  bind:open={sheet}
  detents={["medium", "large"]}
  dragindicator="visible"
  presentationbackground={{ glass: "regular" }}
>
  <div class="flex flex-col items-center gap-3 w-fit p-4">
    <p font="title2" weight="semibold">A sheet</p>
    <p color="secondary">Drag it up, or swipe it away.</p>
    <button onclick={() => (sheet = false)}>Done</button>
  </div>
</dialog>

<dialog
  bind:open={cover}
  presentation="full-screen"
  closedby="none"
  presentationbackground="clear"
>
  <div class="flex flex-col items-center gap-4 w-fit p-4">
    <p font="title2" weight="semibold">A full-screen cover</p>
    <button variant="prominent" onclick={() => (cover = false)}>Close</button>
  </div>
</dialog>

<dialog bind:open={clearing} role="alertdialog">
  <h2>Clear your history?</h2>
  <p>This can't be undone.</p>
  <button role="cancel">Cancel</button>
  <button role="destructive" onclick={() => (cleared = true)}>Clear</button>
</dialog>

<dialog bind:open={renaming} role="alertdialog">
  <h2>Rename the album</h2>
  <input placeholder="Album name" bind:value={draft} />
  <button role="cancel">Cancel</button>
  <button onclick={() => (album = draft)}>Rename</button>
</dialog>

<dialog
  bind:open={writing}
  detents={["medium", "large"]}
  sizing="form"
  contentinteraction="scrolls"
  confirmdismiss={note !== ""}
  oncancel={(event) => {
    if (note === "") return;
    event.preventDefault();
    asking = true;
  }}
>
  <sn-stack>
    <sn-screen title="New note">
      <form>
        <sn-section>
          <input testid="draft-field" placeholder="Note" bind:value={note} />
          <p color="secondary">
            Swipe the sheet down while the note has text in it.
          </p>
        </sn-section>
        <sn-section>
          {#each Array.from({ length: 20 }, (_, index) => index + 1) as line (line)}
            <p>Line {line}</p>
          {/each}
        </sn-section>
      </form>
    </sn-screen>
  </sn-stack>
  <dialog bind:open={asking} role="alertdialog" presentation="sheet">
    <h2>Discard this note?</h2>
    <p>The note hasn't been saved.</p>
    <button
      role="destructive"
      onclick={() => {
        note = "";
        outcome = "discarded";
        writing = false;
      }}
    >
      Discard
    </button>
    <button role="cancel" onclick={() => (outcome = "kept")}>
      Keep editing
    </button>
  </dialog>
</dialog>

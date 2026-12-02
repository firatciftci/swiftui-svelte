<script lang="ts">
  let open = $state(false);
  let draft = $state("Buy milk");
  let outcome = $state("none");
</script>

<vstack spacing={12}>
  <button variant="bordered" onclick={() => (open = true)}>Write a note</button>
  <p testid="draft-outcome" color="secondary">{outcome}</p>
</vstack>
{#if open}
  <sheet
    detents={["medium", "large"]}
    sizing="form"
    contentinteraction="scrolls"
    onpresentedchange={() => (open = false)}
  >
    <sn-stack>
      <sn-screen title="New note">
        <form>
          <sn-section>
            <input
              testid="draft-field"
              placeholder="Note"
              bind:value={draft}
            />
            <p color="secondary"
              >Swipe the sheet down while the note has text in it.</p
            >
          </sn-section>
          <sn-section>
            {#each Array.from({ length: 20 }, (_, index) => index + 1) as line (line)}
              <p>Line {line}</p>
            {/each}
          </sn-section>
        </form>
      </sn-screen>
    </sn-stack>
    {#if draft !== ""}
      <dismissalconfirmation title="Discard this note?">
        <button
          role="destructive"
          onclick={() => {
            draft = "";
            outcome = "discarded";
          }}>Discard</button
        >
        <button role="cancel" onclick={() => (outcome = "kept")}
          >Keep editing</button
        >
        <p>The note hasn't been saved.</p>
      </dismissalconfirmation>
    {/if}
  </sheet>
{/if}

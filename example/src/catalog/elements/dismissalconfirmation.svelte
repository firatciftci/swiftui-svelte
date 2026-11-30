<script lang="ts">
  let open = $state(false);
  let draft = $state("Buy milk");
  let outcome = $state("none");
</script>

<vstack spacing={12}>
  <btn variant="bordered" onclick={() => (open = true)}>Write a note</btn>
  <txt testid="draft-outcome" color="secondary">{outcome}</txt>
</vstack>
{#if open}
  <sheet
    detents={["medium", "large"]}
    sizing="form"
    contentinteraction="scrolls"
    onpresentedchange={() => (open = false)}
  >
    <navstack>
      <screen title="New note">
        <formview>
          <sectionview>
            <textfield
              testid="draft-field"
              placeholder="Note"
              bind:value={draft}
            />
            <txt color="secondary"
              >Swipe the sheet down while the note has text in it.</txt
            >
          </sectionview>
          <sectionview>
            {#each Array.from({ length: 20 }, (_, index) => index + 1) as line (line)}
              <txt>Line {line}</txt>
            {/each}
          </sectionview>
        </formview>
      </screen>
    </navstack>
    {#if draft !== ""}
      <dismissalconfirmation title="Discard this note?">
        <btn
          role="destructive"
          onclick={() => {
            draft = "";
            outcome = "discarded";
          }}>Discard</btn
        >
        <btn role="cancel" onclick={() => (outcome = "kept")}>Keep editing</btn>
        <txt>The note hasn't been saved.</txt>
      </dismissalconfirmation>
    {/if}
  </sheet>
{/if}

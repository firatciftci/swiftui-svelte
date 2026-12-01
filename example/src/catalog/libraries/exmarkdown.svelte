<script lang="ts">
  import Markdown from "svelte-exmarkdown";

  let md = $state(
    "# Release notes\n\nThis build adds **offline mode** and fixes a few _rare_ crashes.\n\n- Sync resumes when you're back online\n- Drafts save every few seconds\n\nRead more on [svelte.dev](https://svelte.dev).",
  );
</script>

<scrollview>
  <vstack spacing={12} padding alignment="leading">
    <texteditor testid="markdown-source" bind:value={md} height={160} />
    <divider />
    <vstack testid="markdown-preview" spacing={12} alignment="leading">
      <Markdown {md} />
    </vstack>
  </vstack>
</scrollview>

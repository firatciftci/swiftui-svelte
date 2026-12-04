<script lang="ts">
  import Markdown from "svelte-exmarkdown";

  let md = $state(
    "# Release notes\n\nThis build adds **offline mode** and fixes a few _rare_ crashes.\n\n- Sync resumes when you're back online\n- Drafts save every few seconds\n\nRead more on [svelte.dev](https://svelte.dev).",
  );
</script>

<div class="overflow-y-auto">
  <vstack spacing={12} padding alignment="leading">
    <textarea
      testid="markdown-source"
      aria-label="Markdown"
      bind:value={md}
      height={160}
    />
    <hr />
    <vstack testid="markdown-preview" spacing={12} alignment="leading">
      <Markdown {md} />
    </vstack>
  </vstack>
</div>

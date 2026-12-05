<script lang="ts">
  import Markdown from "svelte-exmarkdown";

  let md = $state(
    "# Release notes\n\nThis build adds **offline mode** and fixes a few _rare_ crashes.\n\n- Sync resumes when you're back online\n- Drafts save every few seconds\n\nRead more on [svelte.dev](https://svelte.dev).",
  );
</script>

<div class="overflow-y-auto">
  <div class="flex flex-col items-start gap-3 w-full p-4">
    <textarea
      class="w-full"
      testid="markdown-source"
      aria-label="Markdown"
      bind:value={md}
      height={160}
    />
    <hr class="self-stretch" />
    <div
      class="flex flex-col items-start gap-3 self-stretch"
      testid="markdown-preview"
    >
      <Markdown {md} />
    </div>
  </div>
</div>

<script lang="ts">
  let count = $state(0);
  let style = $state("Plain");
</script>

<vstack toolbarrole="editor" spacing={8}>
  <txt font="largeTitle" weight="bold">{count}</txt>
  <txt testid="text-style">Style: {style}</txt>
  <sn-toolbar visibilitypriority="high">
    <button onclick={() => count++}>
      <sn-icon name="sf:plus" label="Add one"></sn-icon>
    </button>
  </sn-toolbar>
  <sn-toolbar placement="secondaryAction" customizationid="catalog-formatting">
    <button id="bold" onclick={() => (style = "Bold")}>
      <sn-label title="Bold" symbol="bold"></sn-label>
    </button>
    <button id="italic" onclick={() => (style = "Italic")}>
      <sn-label title="Italic" symbol="italic"></sn-label>
    </button>
    <button id="underline" onclick={() => (style = "Underline")}>
      <sn-label title="Underline" symbol="underline"></sn-label>
    </button>
  </sn-toolbar>
</vstack>

<script lang="ts">
  let count = $state(0);
  let style = $state("Plain");
</script>

<div class="flex flex-col items-center gap-2 w-fit" ios:toolbar-role="editor">
  <p font="largeTitle" weight="bold">{count}</p>
  <p testid="text-style">Style: {style}</p>
  <sn-toolbar visibilitypriority="high">
    <button onclick={() => count++}>
      <sn-icon name="sf:plus" label="Add one"></sn-icon>
    </button>
  </sn-toolbar>
  <sn-toolbar placement="secondaryAction" customizationid="catalog-formatting">
    <button id="bold" onclick={() => (style = "Bold")}>
      <sn-label title="Bold" icon="sf:bold"></sn-label>
    </button>
    <button id="italic" onclick={() => (style = "Italic")}>
      <sn-label title="Italic" icon="sf:italic"></sn-label>
    </button>
    <button id="underline" onclick={() => (style = "Underline")}>
      <sn-label title="Underline" icon="sf:underline"></sn-label>
    </button>
  </sn-toolbar>
</div>

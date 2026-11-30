<script lang="ts">
  let count = $state(0);
  let style = $state("Plain");
</script>

<vstack toolbarrole="editor" spacing={8}>
  <txt font="largeTitle" weight="bold">{count}</txt>
  <txt testid="text-style">Style: {style}</txt>
  <toolbar visibilitypriority="high">
    <btn onclick={() => count++}>
      <sfsymbol name="plus" label="Add one"></sfsymbol>
    </btn>
  </toolbar>
  <toolbar placement="secondaryAction" customizationid="catalog-formatting">
    <btn id="bold" onclick={() => (style = "Bold")}>
      <labelview title="Bold" symbol="bold"></labelview>
    </btn>
    <btn id="italic" onclick={() => (style = "Italic")}>
      <labelview title="Italic" symbol="italic"></labelview>
    </btn>
    <btn id="underline" onclick={() => (style = "Underline")}>
      <labelview title="Underline" symbol="underline"></labelview>
    </btn>
  </toolbar>
</vstack>

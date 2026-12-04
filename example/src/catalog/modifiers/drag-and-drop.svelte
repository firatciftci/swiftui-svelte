<script lang="ts">
  const fruits = [
    { name: "Apple", color: "#b91c1c" },
    { name: "Pear", color: "#15803d" },
    { name: "Plum", color: "#7e22ce" },
  ] as const;
  const basket: Array<string> = $state([]);
  let isTargeted = $state(false);
  let highlights = $state(0);

  function drop(event: DragEvent): void {
    const name = event.dataTransfer?.getData("text/plain") ?? "";
    if (name !== "") basket.push(name);
  }
</script>

<vstack spacing={16} padding alignment="leading">
  <p font="headline">Drag a fruit into the basket</p>
  <div class="flex flex-wrap gap-2">
    {#each fruits as fruit (fruit.name)}
      <p
        testid={`fruit-${fruit.name}`}
        padding
        color="white"
        background={fruit.color}
        radius={8}
        draggable="true"
        ondragstart={(event) => {
          event.dataTransfer?.setData(
            "application/json",
            JSON.stringify(fruit),
          );
          event.dataTransfer?.setData("text/plain", fruit.name);
        }}
      >
        {fruit.name}
      </p>
    {/each}
    <p
      testid="fruit-word"
      padding
      background="secondarySystemBackground"
      radius={8}
      draggable="true"
      ondragstart={(event) =>
        event.dataTransfer?.setData("text/plain", "Banana")}
    >
      Banana
    </p>
  </div>
  <vstack
    spacing={8}
    padding
    maxwidth="infinity"
    minheight={120}
    background={isTargeted ? "mint" : "secondarySystemBackground"}
    radius={12}
    ondragenter={() => {
      isTargeted = true;
      highlights += 1;
    }}
    ondragover={(event) => event.preventDefault()}
    ondragleave={() => (isTargeted = false)}
    ondrop={drop}
  >
    <sn-icon name="sf:basket" font="largeTitle" color="secondary" />
    <p testid="basket-contents" ios:fixed-size="vertical">
      {basket.length === 0 ? "The basket is empty" : basket.join(", ")}
    </p>
    <sn-context-menu>
      <button role="destructive" onclick={() => basket.splice(0)}>
        <sn-label title="Empty the basket" icon="sf:trash" />
      </button>
      <div class="flex flex-col items-center gap-2 w-fit p-6" slot="preview">
        <sn-icon name="sf:basket.fill" font="largeTitle" color="accent" />
        <p font="headline">{basket.length} in the basket</p>
      </div>
    </sn-context-menu>
  </vstack>
  <p testid="basket-highlights" font="caption" color="secondary">
    Highlights: {highlights}
  </p>
</vstack>

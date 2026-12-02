<script lang="ts">
  import type { DropValue } from "@sveltenative/swiftui";

  const fruits = [
    { name: "Apple", color: "red" },
    { name: "Pear", color: "green" },
    { name: "Plum", color: "purple" },
  ] as const;
  const basket: Array<string> = $state([]);
  let isTargeted = $state(false);
  let highlights = $state(0);

  function drop(event: DropValue): void {
    for (const item of event.items) {
      if (typeof item === "string") basket.push(item);
      else if (
        item != null &&
        typeof item === "object" &&
        "name" in item &&
        typeof item.name === "string"
      )
        basket.push(item.name);
    }
  }
</script>

<vstack spacing={16} padding alignment="leading">
  <p font="headline">Drag a fruit into the basket</p>
  <hstack spacing={8}>
    {#each fruits as fruit (fruit.name)}
      <p
        testid={`fruit-${fruit.name}`}
        padding
        color="white"
        background={fruit.color}
        radius={8}
        draggable={fruit}
      >
        {fruit.name}
      </p>
    {/each}
    <p
      testid="fruit-word"
      padding
      background="secondarySystemBackground"
      radius={8}
      draggable="Banana"
    >
      Banana
    </p>
  </hstack>
  <vstack
    spacing={8}
    padding
    maxwidth="infinity"
    minheight={120}
    background={isTargeted ? "mint" : "secondarySystemBackground"}
    radius={12}
    ondrop={({ detail }) => drop(detail)}
    ondroptargetchange={({ detail: targeted }) => {
      isTargeted = targeted;
      if (targeted) highlights += 1;
    }}
  >
    <sn-icon name="sf:basket" font="largeTitle" color="secondary" />
    <p testid="basket-contents">
      {basket.length === 0 ? "The basket is empty" : basket.join(", ")}
    </p>
  </vstack>
  <p testid="basket-highlights" font="caption" color="secondary">
    Highlights: {highlights}
  </p>
</vstack>

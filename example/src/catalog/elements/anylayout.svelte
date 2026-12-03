<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  const layouts = ["vstack", "hstack", "zstack", "flowstack"] as const;
  const tiles = [
    { title: "One", color: "blue", size: 100 },
    { title: "Two", color: "teal", size: 76 },
    { title: "Three", color: "indigo", size: 56 },
  ] as const;
  let index = $state(0);
  let created = $state(0);
</script>

<scrollview>
  <vstack
    spacing={16}
    alignment="leading"
    maxwidth="infinity"
    framealignment="leading"
    padding
  >
    <button
      variant="bordered"
      onclick={() =>
        withAnimation(() => (index = (index + 1) % layouts.length), "bouncy")}
      >Switch layout</button
    >
    <p font="headline" design="monospaced" testid="layout-name">
      {layouts[index]}
    </p>
    <anylayout layout={layouts[index]} spacing={12} alignment="topLeading">
      {#each tiles as tile (tile.title)}
        <p
          width={tile.size}
          height={tile.size}
          font="subheadline"
          background={tile.color}
          color="white"
          radius={10}
          testid="tile-{tile.title}"
          onappear={() => created++}
        >
          {tile.title}
        </p>
      {/each}
    </anylayout>
    <p color="secondary" testid="tiles-created">Tiles created: {created}</p>
  </vstack>
</scrollview>

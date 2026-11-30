<script lang="ts">
  let placement = $state<"expanded" | "inline" | null>(null);
  const tracks = Array.from({ length: 40 }, (_, index) => `Track ${index + 1}`);
</script>

<tabview minimize="onScrollDown">
  <tab title="Library" symbol="music.note.list">
    <list>
      {#each tracks as track (track)}
        <txt>{track}</txt>
      {/each}
    </list>
  </tab>
  <tab title="Radio" symbol="dot.radiowaves.left.and.right">
    <txt color="secondary">Nothing on the radio</txt>
  </tab>
  <bottomaccessory onplacementchange={(value) => (placement = value)}>
    <hstack spacing={8}>
      <sfsymbol name="play.fill" />
      <txt>Track 1</txt>
      {#if placement === "expanded"}
        <txt color="secondary">The Catalog Band</txt>
      {/if}
      <txt testid="accessory-placement" font="caption" color="secondary"
        >{placement ?? "unknown"}</txt
      >
    </hstack>
  </bottomaccessory>
</tabview>

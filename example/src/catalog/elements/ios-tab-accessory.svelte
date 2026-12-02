<script lang="ts">
  let placement = $state<"expanded" | "inline" | null>(null);
  const tracks = Array.from({ length: 40 }, (_, index) => `Track ${index + 1}`);
</script>

<sn-tabs minimize="onScrollDown">
  <sn-tab title="Library" symbol="music.note.list">
    <sn-list>
      {#each tracks as track (track)}
        <txt>{track}</txt>
      {/each}
    </sn-list>
  </sn-tab>
  <sn-tab title="Radio" symbol="dot.radiowaves.left.and.right">
    <txt color="secondary">Nothing on the radio</txt>
  </sn-tab>
  <ios:tab-accessory onplacementchange={(value) => (placement = value)}>
    <hstack spacing={8}>
      <sn-icon name="sf:play.fill" />
      <txt>Track 1</txt>
      {#if placement === "expanded"}
        <txt color="secondary">The Catalog Band</txt>
      {/if}
      <txt testid="accessory-placement" font="caption" color="secondary"
        >{placement ?? "unknown"}</txt
      >
    </hstack>
  </ios:tab-accessory>
</sn-tabs>

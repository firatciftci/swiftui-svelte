<script lang="ts">
  let placement = $state<"expanded" | "inline" | null>(null);
  const tracks = Array.from({ length: 40 }, (_, index) => `Track ${index + 1}`);
</script>

<sn-tabs minimize="onScrollDown">
  <sn-tab title="Library" icon="sf:music.note.list">
    <sn-list>
      {#each tracks as track (track)}
        <p>{track}</p>
      {/each}
    </sn-list>
  </sn-tab>
  <sn-tab title="Radio" icon="sf:dot.radiowaves.left.and.right">
    <p color="secondary">Nothing on the radio</p>
  </sn-tab>
  <ios:tab-accessory
    onplacementchange={({ detail: value }) => (placement = value)}
  >
    <div class="flex items-center gap-2 px-4">
      <sn-icon name="sf:play.fill" />
      <p testid="now-playing-track" class="truncate">Track 1</p>
      {#if placement === "expanded"}
        <p testid="now-playing-artist" class="truncate" color="secondary">
          The Catalog Band
        </p>
      {/if}
      <p
        testid="accessory-placement"
        class="truncate"
        font="caption"
        color="secondary"
      >
        {placement ?? "unknown"}
      </p>
    </div>
  </ios:tab-accessory>
</sn-tabs>

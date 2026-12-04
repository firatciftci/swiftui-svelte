<script lang="ts">
  let pinned = $state(false);
  let opened = $state("Nothing opened yet");
</script>

<div class="flex flex-col items-start gap-4 w-fit p-4">
  <div
    class="flex items-center gap-2 w-fit p-4"
    background="secondarySystemBackground"
    radius={12}
  >
    <sn-icon name={pinned ? "sf:pin.fill" : "sf:doc"} color="accent" />
    <p testid="report">Quarterly report</p>
    <sn-context-menu>
      <button onclick={() => (pinned = !pinned)}>
        <sn-label title={pinned ? "Unpin" : "Pin"} icon="sf:pin" />
      </button>
      <hr />
      <button role="destructive">
        <sn-label title="Delete" icon="sf:trash" />
      </button>
    </sn-context-menu>
  </div>
  <div
    class="flex flex-col items-center gap-0.5 w-fit p-4"
    testid="photo"
    background="secondarySystemBackground"
    radius={12}
  >
    <p>Touch and hold for a preview</p>
    <sn-context-menu>
      <button onclick={() => (opened = "Opened Beach.jpg")}>
        <sn-label title="Open" icon="sf:arrow.up.forward.app" />
      </button>
      <div
        class="flex flex-col items-center gap-2 box-content p-6"
        slot="preview"
        width={260}
      >
        <sn-icon name="sf:photo" font="largeTitle" color="accent" />
        <p font="headline">Beach.jpg</p>
      </div>
    </sn-context-menu>
  </div>
  <p testid="menu-status">{pinned ? "Pinned" : "Not pinned"}, {opened}</p>
</div>

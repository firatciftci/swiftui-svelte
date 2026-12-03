<script lang="ts">
  let pinned = $state(false);
  let opened = $state("Nothing opened yet");
</script>

<vstack spacing={16} padding alignment="leading">
  <hstack
    spacing={8}
    padding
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
  </hstack>
  <vstack
    testid="photo"
    padding
    background="secondarySystemBackground"
    radius={12}
  >
    <p>Touch and hold for a preview</p>
    <sn-context-menu>
      <button onclick={() => (opened = "Opened Beach.jpg")}>
        <sn-label title="Open" icon="sf:arrow.up.forward.app" />
      </button>
      <vstack slot="preview" spacing={8} padding={24} width={260}>
        <sn-icon name="sf:photo" font="largeTitle" color="accent" />
        <p font="headline">Beach.jpg</p>
      </vstack>
    </sn-context-menu>
  </vstack>
  <p testid="menu-status">{pinned ? "Pinned" : "Not pinned"}, {opened}</p>
</vstack>

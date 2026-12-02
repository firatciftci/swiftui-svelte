<script lang="ts">
  let pinned = $state(false);
</script>

<hstack spacing={8} padding background="secondarySystemBackground" radius={12}>
  <sn-icon name={pinned ? "sf:pin.fill" : "sf:doc"} color="accent" />
  <txt>Quarterly report</txt>
  <contextmenu>
    <button onclick={() => (pinned = !pinned)}>
      <sn-label title={pinned ? "Unpin" : "Pin"} symbol="pin" />
    </button>
    <hr />
    <button role="destructive">
      <sn-label title="Delete" symbol="trash" />
    </button>
  </contextmenu>
</hstack>

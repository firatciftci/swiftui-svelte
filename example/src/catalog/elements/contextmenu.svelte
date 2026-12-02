<script lang="ts">
  let pinned = $state(false);
</script>

<hstack spacing={8} padding background="secondarySystemBackground" radius={12}>
  <sn-icon name={pinned ? "pin.fill" : "doc"} color="accent" />
  <p>Quarterly report</p>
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

<script lang="ts">
  const { pinned }: { pinned: boolean } = $props();
</script>

<sn-label title="Inbox" icon="material-symbols:inbox" />
<sn-label title="Pinned" icon={pinned ? "sf:pin.fill" : "sf:pin"} />

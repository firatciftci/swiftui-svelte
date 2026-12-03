<script lang="ts">
  let moved = $state("Drag the ticket onto the board");
</script>

<vstack spacing={16} padding alignment="leading">
  <hstack
    testid="ticket"
    a11ychildren="combine"
    spacing={8}
    padding
    background="orange"
    radius={8}
    draggable="true"
    ondragstart={(event) =>
      event.dataTransfer?.setData("text/plain", "Ticket 42")}
  >
    <sn-icon name="sf:ticket" />
    <p>Ticket 42</p>
    <sn-drag-image>
      <sn-label
        title="Moving ticket 42"
        icon="sf:arrow.up.and.down.and.arrow.left.and.right"
        padding
        background="yellow"
        radius={16}
      />
    </sn-drag-image>
  </hstack>
  <vstack
    padding
    maxwidth="infinity"
    minheight={120}
    background="secondarySystemBackground"
    radius={12}
    ondrop={(event) =>
      (moved = `Moved ${event.dataTransfer?.getData("text/plain") ?? ""} to the board`)}
  >
    <p testid="board-status">{moved}</p>
  </vstack>
</vstack>

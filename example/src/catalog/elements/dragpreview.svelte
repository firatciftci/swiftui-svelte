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
    draggable="Ticket 42"
  >
    <sn-icon name="sf:ticket" />
    <txt>Ticket 42</txt>
    <dragpreview>
      <sn-label
        title="Moving ticket 42"
        symbol="arrow.up.and.down.and.arrow.left.and.right"
        padding
        background="yellow"
        radius={16}
      />
    </dragpreview>
  </hstack>
  <vstack
    padding
    maxwidth="infinity"
    minheight={120}
    background="secondarySystemBackground"
    radius={12}
    ondrop={(drop) => (moved = `Moved ${drop.items.join(", ")} to the board`)}
  >
    <txt testid="board-status">{moved}</txt>
  </vstack>
</vstack>

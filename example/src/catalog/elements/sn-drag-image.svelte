<script lang="ts">
  let moved = $state("Drag the ticket onto the board");
</script>

<div class="flex flex-col items-start gap-4 w-full p-4">
  <div
    class="flex items-center gap-2 w-fit p-4"
    testid="ticket"
    role="group"
    background="orange"
    color="black"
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
  </div>
  <div
    class="flex flex-col items-center justify-center gap-0.5 self-stretch box-content p-4"
    minheight={120}
    background="secondarySystemBackground"
    radius={12}
    ondrop={(event) =>
      (moved = `Moved ${event.dataTransfer?.getData("text/plain") ?? ""} to the board`)}
  >
    <p testid="board-status">{moved}</p>
  </div>
</div>

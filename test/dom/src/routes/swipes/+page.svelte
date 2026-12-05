<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Swipes";

  let messages = $state(["Lunch", "Invoice", "Photos"]);
  const flagged = $state<Array<string>>([]);
  let notes = $state(["Keep", "Trim", "Sort"]);
  let zoom = $state(100);
  let isPinFull = $state(false);
  let group: HTMLElement | undefined = $state();

  $effect(() => {
    Object.assign(globalThis, { zoomGroup: group });
  });
  const events: Array<string> = $state([]);

  const hostileEdge: unknown = "sideways";
  const hostileFull: unknown = "false";

  function deleteMessage(message: string): void {
    messages = messages.filter((other) => other !== message);
    events.push(`delete ${message}`);
  }
</script>

<div class="flex items-center gap-2 w-fit">
  <button
    testid="add-message"
    onclick={() => messages.unshift(`Note ${String(messages.length + 1)}`)}
    >Add</button
  >
  <button
    testid="remove-invoice"
    onclick={() => (messages = messages.filter((other) => other !== "Invoice"))}
    >Remove Invoice</button
  >
  <button testid="full-pin" onclick={() => (isPinFull = true)}>Full pin</button>
</div>
<p testid="events">{events.join(",")}</p>
<sn-list testid="messages">
  {#each messages as message (message)}
    <div testid="row-{message}">
      <button
        testid="open-{message}"
        onclick={() => events.push(`open ${message}`)}
        >{message}{flagged.includes(message) ? " flagged" : ""}</button
      >
      <sn-swipe-actions>
        <!-- svelte-ignore a11y_unknown_role -->
        <button role="destructive" onclick={() => deleteMessage(message)}
          >Delete</button
        >
        <button tint="orange" onclick={() => events.push(`archive ${message}`)}
          >Archive</button
        >
      </sn-swipe-actions>
      <sn-swipe-actions edge="leading">
        <button
          onclick={() => {
            flagged.push(message);
            events.push(`flag ${message}`);
          }}>Flag</button
        >
      </sn-swipe-actions>
    </div>
  {/each}
</sn-list>
<sn-list
  testid="notes"
  ondelete={({ detail: indices }) => {
    events.push(`notes delete ${indices.join(" ")}`);
    notes = notes.filter((_, index) => !indices.includes(index));
  }}
>
  {#each notes as note (note)}
    <p testid="note-{note}">{note}</p>
  {/each}
  <div testid="reveal-only">
    <p>Reveal only</p>
    <sn-swipe-actions fullswipe={isPinFull}>
      <button onclick={() => events.push("pin")}>Pin</button>
    </sn-swipe-actions>
  </div>
  <div testid="hostile">
    <p>Hostile</p>
    <sn-swipe-actions
      edge={hostileEdge as "leading"}
      fullswipe={hostileFull as boolean}
    >
      <button onclick={() => events.push("hostile")}>Mute</button>
    </sn-swipe-actions>
  </div>
</sn-list>
<div dir="rtl">
  <sn-list testid="rtl">
    <div testid="rtl-row">
      <p>Right to left</p>
      <sn-swipe-actions>
        <button onclick={() => events.push("rtl trailing")}>End</button>
      </sn-swipe-actions>
      <sn-swipe-actions edge="leading">
        <button onclick={() => events.push("rtl leading")}>Start</button>
      </sn-swipe-actions>
    </div>
  </sn-list>
</div>
<sn-control-group title="Zoom" testid="zoom" bind:this={group}>
  <button onclick={() => (zoom -= 10)}>Zoom out</button>
  <button onclick={() => (zoom += 10)}>Zoom in</button>
</sn-control-group>
<sn-control-group testid="labeled">
  <label>Text size</label>
  <button>Smaller</button>
  <button>Larger</button>
</sn-control-group>
<sn-control-group title="<b>Bold</b>" testid="hostile-group" disabled>
  <button onclick={() => events.push("disabled")}>Hidden</button>
</sn-control-group>
<p testid="zoom-value">{zoom}%</p>

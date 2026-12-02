<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  const items = $state([1, 2, 3]);
  let saved = $state(false);
  let shifted = $state(false);
  let sprung = $state(false);
  let zoomed = $state(false);
  let count = $state(0);
  let liked = $state(false);
  let grown = $state(false);
  let growth = $state<string | null>(null);
  let noted = $state(false);
  let note = $state("The note is hidden.");
  let next = 4;
</script>

<vstack spacing={16} padding>
  <hstack spacing={8} animated animation="snappy">
    {#each items as item (item)}
      <p
        width={40}
        height={40}
        color="white"
        background="blue"
        radius={8}
        transition={["scale", "opacity"]}
      >
        {item}
      </p>
    {/each}
  </hstack>
  <hstack>
    <button variant="bordered" onclick={() => items.push(next++)}>Add</button>
    <button variant="bordered" onclick={() => items.shift()}>Remove</button>
  </hstack>
  <button
    variant="prominent"
    onclick={() => withAnimation(() => (saved = !saved), "bouncy")}
  >
    Save
  </button>
  <button
    variant="bordered"
    onclick={() =>
      withAnimation(() => (shifted = !shifted), {
        type: "timingCurve",
        curve: [0.4, 0, 0.2, 1],
        duration: 400,
      })}
  >
    Curved
  </button>
  <hstack spacing={16}>
    <p
      width={96}
      height={40}
      color="white"
      background="teal"
      radius={8}
      offset={{ x: shifted ? 120 : 0 }}
    >
      Curved
    </p>
    <p
      disablesanimations
      width={96}
      height={40}
      color="white"
      background="orange"
      radius={8}
      offset={{ x: shifted ? 120 : 0 }}
    >
      Instant
    </p>
  </hstack>
  <button
    variant="bordered"
    onclick={() =>
      withAnimation(() => (sprung = !sprung), { stiffness: 170, damping: 8 })}
  >
    Spring
  </button>
  <p
    width={96}
    height={40}
    color="white"
    background="pink"
    radius={8}
    offset={{ x: sprung ? 120 : 0 }}
  >
    Sprung
  </p>
  <vstack spacing={12} namespace>
    {#if shifted}
      <p
        matchedid="badge"
        font="title"
        color="white"
        background="purple"
        radius={16}
        padding={16}
      >
        Badge
      </p>
    {:else}
      <p
        matchedid="badge"
        font="caption"
        color="white"
        background="purple"
        radius={8}
        padding={4}
      >
        Badge
      </p>
    {/if}
  </vstack>
  <hstack spacing={16}>
    <button variant="bordered" onclick={() => count--}>−</button>
    <p
      testid="rolling-count"
      font="title"
      monospaceddigit
      contenttransition="numeric"
    >
      {count}
    </p>
    <button variant="bordered" onclick={() => count++}>+</button>
    <button onclick={() => (liked = !liked)}>
      <sn-icon
        name={liked ? "sf:heart.fill" : "sf:heart"}
        label={liked ? "Unlike" : "Like"}
        color="pink"
        font="title2"
        contenttransition="symbol"
      ></sn-icon>
    </button>
  </hstack>
  <button
    variant="bordered"
    onclick={() =>
      withAnimation(
        () => (grown = !grown),
        { type: "easeInOut", duration: 1200 },
        () =>
          (growth = grown
            ? "The cards finished growing."
            : "The cards finished shrinking."),
      )}>Grow the cards</button
  >
  {#if growth != null}
    <p testid="growth" font="footnote" color="secondary">{growth}</p>
  {/if}
  <hstack spacing={12} alignment="top">
    {#each [true, false] as grouped (grouped)}
      <zstack
        width={grown ? 170 : 110}
        height={grown ? 110 : 60}
        alignment="bottomTrailing"
        background="orange"
        radius={12}
        geometrygroup={grouped}
      >
        <p
          color="white"
          weight="semibold"
          maxwidth="infinity"
          maxheight="infinity"
          framealignment="topLeading"
          padding={10}
        >
          {grouped ? "Grouped" : "Not grouped"}
        </p>
        {#if grown}
          <p
            font="caption"
            weight="bold"
            color="orange"
            background="white"
            radius={6}
            padding={{ horizontal: 8, vertical: 4 }}
            offset={{ x: -8, y: -8 }}
            transition="scale"
          >
            New
          </p>
        {/if}
      </zstack>
    {/each}
  </hstack>
  <button variant="bordered" onclick={() => (noted = !noted)}>
    {noted ? "Hide the note" : "Show the note"}
  </button>
  <p testid="note-status" font="footnote" color="secondary">{note}</p>
  {#if noted}
    <p
      padding={12}
      background="yellow"
      radius={8}
      in={{ move: "leading" }}
      out="opacity"
      animation={{ type: "easeInOut", duration: 600 }}
      onintroend={() => (note = "The note finished sliding in.")}
      onoutroend={() => (note = "The note finished fading out.")}
    >
      This note slides in and fades out.
    </p>
  {/if}
  <button testid="zoom-card" onclick={() => (zoomed = true)}>
    <hstack
      spacing={12}
      padding={16}
      background="indigo"
      radius={16}
      matchedtransitionsource="trip"
    >
      <sn-icon name="sf:airplane" font="title2" color="white"></sn-icon>
      <p font="headline" color="white">Zoom into a sheet</p>
    </hstack>
  </button>
  {#if zoomed}
    <sheet
      navigationtransition={{ zoom: "trip" }}
      onpresentedchange={() => (zoomed = false)}
    >
      <vstack spacing={12} padding>
        <sn-icon name="sf:airplane" font="largeTitle" color="indigo"></sn-icon>
        <p font="title">Zoomed in</p>
        <button variant="bordered" onclick={() => (zoomed = false)}
          >Close</button
        >
      </vstack>
    </sheet>
  {/if}
  {#if saved}
    <p
      in={{ move: "top" }}
      out="opacity"
      animation={{ type: "spring", bounce: 0.4 }}
    >
      Saved!
    </p>
  {/if}
</vstack>

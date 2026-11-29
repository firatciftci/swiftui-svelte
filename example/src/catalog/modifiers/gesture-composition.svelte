<script lang="ts">
  let taps = $state(0);
  let presses = $state(0);
  let knob = $state(0);
  let scrolled = $state(0);
  let lifted = $state(false);
  let drags = $state(0);
  let lift = $state({ x: 0, y: 0 });
  const priorities = ["normal", "high", "simultaneous"] as const;
  let priority: (typeof priorities)[number] = $state("normal");
  let outer = $state(0);
  let inner = $state(0);
</script>

<scrollview>
  <vstack spacing={16} padding alignment="leading">
    <txt font="headline">Tap or hold</txt>
    <txt
      testid="conflict-card"
      padding
      background="mint"
      radius={8}
      ontap={() => (taps += 1)}
      onlongpress={() => (presses += 1)}>Tap or hold the card</txt
    >
    <txt testid="conflict-result" font="caption" color="secondary"
      >Taps: {taps}, long presses: {presses}</txt
    >
    <txt font="headline">Drag inside a scroll view</txt>
    <scrollview
      axes="horizontal"
      height={72}
      onscroll={(scroll) => (scrolled = Math.round(scroll.x))}
    >
      <hstack spacing={8} padding>
        <circleshape
          testid="knob"
          a11ylabel="Knob"
          fill="blue"
          width={56}
          height={56}
          ondrag={(event) => (knob = Math.round(event.translation.x))}
        />
        {#each Array.from({ length: 10 }, (_, index) => index + 1) as item (item)}
          <txt padding background="quaternarySystemFill" radius={8}>{item}</txt>
        {/each}
      </hstack>
    </scrollview>
    <txt testid="knob-result" font="caption" color="secondary"
      >Knob distance: {knob}, scroll distance: {scrolled}</txt
    >
    <txt font="headline">A tap inside a tap</txt>
    <picker
      value={priority}
      variant="segmented"
      onchange={(value) =>
        (priority = priorities.find((name) => name === value) ?? priority)}
    >
      <choice value="normal">Normal</choice>
      <choice value="high">High</choice>
      <choice value="simultaneous">Simultaneous</choice>
    </picker>
    <vstack
      padding
      background="mint"
      radius={8}
      gesture={{ priority }}
      ontap={() => (outer += 1)}
    >
      <txt
        testid="inner-card"
        padding
        background="yellow"
        radius={8}
        ontap={() => (inner += 1)}>Tap the inner card</txt
      >
    </vstack>
    <txt testid="nested-result" font="caption" color="secondary"
      >Outer taps: {outer}, inner taps: {inner}</txt
    >
    <txt font="headline">Hold, then drag</txt>
    <txt
      testid="lift-card"
      padding
      background={lifted ? "orange" : "yellow"}
      radius={8}
      offset={lift}
      gesture={{ sequence: ["longpress", "drag"] }}
      onlongpress={() => (lifted = true)}
      ondrag={(event) => {
        drags += 1;
        if (event.phase === "ended") {
          lifted = false;
          lift = { x: 0, y: 0 };
        } else {
          lift = event.translation;
        }
      }}>Hold, then drag</txt
    >
    <txt testid="lift-result" font="caption" color="secondary"
      >Picked up: {lifted ? "yes" : "no"}, drag events: {drags}</txt
    >
  </vstack>
</scrollview>

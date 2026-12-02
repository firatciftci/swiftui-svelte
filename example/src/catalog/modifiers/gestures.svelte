<script lang="ts">
  let last = $state("Try a gesture");
  let drag = $state({ x: 0, y: 0 });
  let zoom = $state(1);
  let angle = $state(0);
  let hovered = $state("Move the pointer over the box");
  let shown = $state(0);
  let taps = $state(0);
  let widest = $state(0);
</script>

<scrollview>
  <vstack spacing={20} padding>
    <txt font="headline">{last}</txt>
    <vstack
      testid="press-card"
      padding
      width={200}
      background="mint"
      radius={8}
      pressed={{ width: 280 }}
      onresize={(size) => (widest = Math.max(widest, Math.round(size.width)))}
      ontap={() => (taps += 1)}
    >
      <txt>Press the card</txt>
    </vstack>
    <txt testid="press-result" font="caption" color="secondary"
      >Taps: {taps}, widest: {widest}</txt
    >
    <zstack>
      <txt
        padding
        background="yellow"
        radius={8}
        ontap={() => (last = "Under the cover")}>Tap under the cover</txt
      >
      <rectangle
        fill="red"
        width={180}
        height={44}
        radius={8}
        opacity={0.3}
        hittestable={false}
        ontap={() => (last = "Cover")}
      />
    </zstack>
    <txt
      padding
      width={240}
      background="quaternarySystemFill"
      radius={8}
      onhover={(event) =>
        (hovered =
          event.phase === "exit"
            ? "Left the box"
            : `${event.phase} at ${Math.round(event.location?.x ?? 0)}, ${Math.round(event.location?.y ?? 0)}`)}
      >{hovered}</txt
    >
    <hstack spacing={12}>
      <txt
        padding
        background="yellow"
        radius={8}
        tapcount={2}
        ontap={() => (last = "Double tap")}>Double-tap me</txt
      >
      <txt
        padding
        background="orange"
        radius={8}
        longpressduration={1000}
        onlongpress={() => (last = "Long press")}>Hold me</txt
      >
    </hstack>
    <zstack
      width={240}
      height={120}
      background="quaternarySystemFill"
      radius={16}
      dragdistance={0}
      ondrag={(event) =>
        (drag = event.phase === "ended" ? { x: 0, y: 0 } : event.translation)}
    >
      <circleshape fill="blue" width={48} height={48} offset={drag} />
    </zstack>
    <zstack
      width={240}
      height={160}
      background="quaternarySystemFill"
      radius={16}
      onmagnify={(event) =>
        (zoom = event.phase === "ended" ? 1 : event.magnification)}
      onrotate={(event) =>
        (angle = event.phase === "ended" ? 0 : event.degrees)}
    >
      <roundedrectangle
        fill="green"
        width={80}
        height={80}
        scale={zoom}
        rotation={angle}
      />
    </zstack>
    <scrollview axes="horizontal" height={56} indicators={false}>
      <hstack spacing={8} padding>
        {#each Array.from({ length: 12 }, (_, index) => index + 1) as item (item)}
          <txt
            padding
            background="blue"
            color="white"
            radius={8}
            visibilitythreshold={0.5}
            onscrollvisibility={(event) => {
              shown = event.visible ? item : shown;
            }}>{item}</txt
          >
        {/each}
      </hstack>
    </scrollview>
    <txt font="caption" color="secondary">Last chip seen: {shown}</txt>
    <button pressed={{ scale: 0.95 }} hovered={{ opacity: 0.8 }}>
      <txt
        padding
        background="blue"
        color="white"
        radius={8}
        pressed={{ color: "yellow" }}
      >
        Press or hover
      </txt>
    </button>
    <hstack spacing={12}>
      <button variant="bordered" hovereffect="lift">Lift</button>
      <button variant="bordered" hovereffect="highlight">Highlight</button>
      <button variant="bordered" hovereffect={false}>No effect</button>
    </hstack>
  </vstack>
</scrollview>

<ios:arrangement variant="overlay" maxheight={320} padding>
  <primary overlayedge="bottom">
    <div
      class="flex items-center gap-6 w-fit p-4"
      background="regularMaterial"
      radius={16}
    >
      <sn-icon name="sf:backward.fill" />
      <sn-icon name="sf:pause.fill" font="title" />
      <sn-icon name="sf:forward.fill" />
    </div>
  </primary>
  <secondary overlayedge="top" ios:fixed-size="vertical">
    <p
      font="largeTitle"
      color="white"
      background="indigo"
      radius={16}
      maxwidth="infinity"
      maxheight="infinity"
    >
      Video
    </p>
  </secondary>
</ios:arrangement>

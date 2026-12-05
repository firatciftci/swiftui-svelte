<script lang="ts">
  const pages = ["orange", "pink", "purple"] as const;
  let hidden = $state(false);
  let removed = $state(false);
</script>

<div class="relative size-full">
  <rectangle
    class="absolute inset-0 -z-10"
    fill="secondarySystemBackground"
    ios:ignores-safe-area
  />
  <div class="overflow-y-auto">
    <div class="flex flex-col items-center gap-3 w-full px-5 py-3">
      <p
        testid="fixed-frame"
        width={200}
        height={44}
        background="mint"
        color="black"
      >
        200 by 44 points
      </p>
      <p linebox={32} background="yellow" color="black">
        One line, 32 points tall
      </p>
      <p
        ios:fixed-size
        ios:layout-priority={1}
        background="green"
        color="black"
      >
        Keeps its ideal size
      </p>
      <div class="flex items-center gap-2 self-stretch">
        <p class="shrink-0" background="orange" color="black">Never wraps</p>
        <p class="grow" background="brown" color="black">
          Takes the rest of the row
        </p>
      </div>
      <p
        class="self-stretch"
        framealignment="leading"
        padding={8}
        background="teal"
        color="black"
      >
        Fills the width
      </p>
      <p
        testid="flexible-frame"
        minwidth={80}
        ios:ideal-width={160}
        maxwidth={240}
        minheight={32}
        ios:ideal-height={44}
        maxheight={60}
        background="cyan"
        color="black"
      >
        Flexible frame
      </p>
      <roundedrectangle class="aspect-video w-full max-w-50" fill="indigo" />
      <div
        class="overflow-x-auto self-stretch"
        snap="view"
        indicators={false}
        ios:safe-area-padding={{ horizontal: 16 }}
        ios:content-margins={{ vertical: 8 }}
      >
        <div class="flex items-center gap-3 w-fit">
          {#each pages as color (color)}
            <roundedrectangle
              fill={color}
              height={80}
              cornerradius={16}
              ios:container-relative-frame={{ fraction: 0.8 }}
            />
          {/each}
        </div>
      </div>
      <div class="grid place-items-center self-stretch">
        <circleshape
          class="col-start-1 row-start-1"
          fill="red"
          width={60}
          height={60}
          offset={{ x: -15 }}
          zindex={1}
        />
        <circleshape
          class="col-start-1 row-start-1"
          fill="blue"
          width={60}
          height={60}
          offset={{ x: 15 }}
        />
      </div>
      <div class="relative self-stretch">
        <div class="flex items-center gap-2 w-fit">
          <p>Inbox</p>
          <sn-icon name="sf:tray" anchorname="inbox" />
        </div>
        <p
          class="absolute -top-2 -right-2"
          positionanchor="inbox"
          font="caption2"
          color="white"
          background="#b91c1c"
          padding={{ horizontal: 4 }}
          clipshape="capsule"
          testid="anchored-badge"
        >
          3
        </p>
      </div>
      <div class="flex items-center gap-2 self-stretch">
        <label class="flex-1"
          ><input
            type="checkbox"
            checked={hidden}
            onchange={(event) => (hidden = event.currentTarget.checked)}
          />
          Hide the badge
        </label>
        <p
          {hidden}
          color="white"
          background="#b91c1c"
          padding={{ horizontal: 8, vertical: 2 }}
          clipshape="capsule"
        >
          Badge
        </p>
      </div>
      <div class="flex items-center gap-2 self-stretch">
        <label class="flex-1"
          ><input
            type="checkbox"
            checked={removed}
            onchange={(event) => (removed = event.currentTarget.checked)}
          />
          Remove the badge
        </label>
        <p
          {removed}
          color="white"
          background="#1d4ed8"
          padding={{ horizontal: 8, vertical: 2 }}
          clipshape="capsule"
        >
          Badge
        </p>
      </div>
    </div>
  </div>
</div>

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
    <vstack spacing={12} padding={{ horizontal: 20, vertical: 12 }}>
      <vstack alignment="--value" spacing={4}>
        <hstack spacing={12}>
          <p color="secondary">Name</p>
          <p
            testid="guide-name"
            ios:alignment-guide={{ id: "--value", at: "leading" }}
          >
            Ada Lovelace
          </p>
        </hstack>
        <hstack spacing={12}>
          <p color="secondary">Occupation</p>
          <p
            testid="guide-job"
            ios:alignment-guide={{ id: "--value", at: "leading" }}
          >
            Mathematician
          </p>
        </hstack>
      </vstack>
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
      <hstack spacing={8}>
        <p shrink={false} background="orange" color="black">Never wraps</p>
        <p grow background="brown" color="black">Takes the rest of the row</p>
      </hstack>
      <p
        maxwidth="infinity"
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
      <roundedrectangle fill="indigo" aspectratio={16 / 9} maxwidth={200} />
      <div
        class="overflow-x-auto"
        snap="view"
        indicators={false}
        ios:safe-area-padding={{ horizontal: 16 }}
        ios:content-margins={{ vertical: 8 }}
      >
        <hstack spacing={12}>
          {#each pages as color (color)}
            <roundedrectangle
              fill={color}
              height={80}
              cornerradius={16}
              ios:container-relative-frame={{ fraction: 0.8 }}
            />
          {/each}
        </hstack>
      </div>
      <div class="grid place-items-center">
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
      <div class="relative">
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
      <hstack>
        <label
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
      </hstack>
      <hstack>
        <label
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
      </hstack>
    </vstack>
  </div>
</div>

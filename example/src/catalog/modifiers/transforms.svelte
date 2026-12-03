<script lang="ts">
  const cards = ["orange", "pink", "purple", "teal"] as const;
  let taps = $state(0);
</script>

<div class="overflow-y-auto">
  <vstack spacing={32} padding>
    <hstack spacing={32}>
      <roundedrectangle fill="orange" width={60} height={60} rotation={30} />
      <roundedrectangle
        fill="pink"
        width={60}
        height={60}
        rotation={-15}
        rotationanchor="bottomLeading"
      />
      <roundedrectangle
        fill="purple"
        width={60}
        height={60}
        scale={{ x: 1.2, y: 0.8 }}
        scaleanchor="bottom"
      />
    </hstack>
    <div
      class="relative"
      width={200}
      height={80}
      background="quaternarySystemFill"
      radius={12}
    >
      <circleshape
        class="absolute"
        fill="teal"
        width={24}
        height={24}
        position={{ x: 40, y: 40 }}
      />
      <circleshape
        class="absolute inset-0 m-auto"
        fill="teal"
        width={24}
        height={24}
        offset={{ x: 40 }}
      />
    </div>
    <img
      src="asset:Logo"
      fit="fill"
      width={80}
      height={80}
      clipshape="circle"
      alt="Svelte Native logo"
    />
    <hstack spacing={64} padding={{ vertical: 20 }}>
      <vstack spacing={32}>
        <vstack
          width={60}
          height={60}
          background="quaternarySystemFill"
          testid="unclipped-box"
          aria-label="Circle that overflows its box"
        >
          <circleshape fill="orange" width={50} height={50} scale={2} />
        </vstack>
        <p font="caption">Not clipped</p>
      </vstack>
      <vstack spacing={32}>
        <vstack
          width={60}
          height={60}
          background="quaternarySystemFill"
          clipped
          testid="clipped-box"
          aria-label="Circle clipped to its box"
        >
          <circleshape fill="orange" width={50} height={50} scale={2} />
        </vstack>
        <p font="caption">Clipped</p>
      </vstack>
    </hstack>
    <div
      class="overflow-x-auto"
      snap="view"
      indicators={false}
      ios:safe-area-padding={{ horizontal: 16 }}
    >
      <hstack testid="transform-cards" spacing={12}>
        {#each cards as color (color)}
          <vstack
            width={160}
            height={100}
            background={color}
            radius={16}
            scrolltransition={{ opacity: [0.3, 1], scale: [0.85, 1] }}
          >
            <p
              font="headline"
              color="white"
              parallax={{ axis: "horizontal", factor: 0.3 }}
            >
              {color}
            </p>
          </vstack>
        {/each}
      </hstack>
    </div>
    <hstack padding ios:content-shape="rectangle" onclick={() => taps++}>
      <p>Tap anywhere in this row</p>
      <div class="flex-1"></div>
      <p>{taps}</p>
    </hstack>
  </vstack>
</div>

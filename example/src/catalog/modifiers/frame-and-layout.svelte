<script lang="ts">
  const pages = ["orange", "pink", "purple"] as const;
  let hidden = $state(false);
  let removed = $state(false);
</script>

<zstack>
  <rectangle fill="secondarySystemBackground" ignoressafearea />
  <scrollview>
    <vstack spacing={12} padding={{ horizontal: 20, vertical: 12 }}>
      <vstack alignment="--value" spacing={4}>
        <hstack spacing={12}>
          <txt color="secondary">Name</txt>
          <txt
            testid="guide-name"
            alignmentguide={{ id: "--value", at: "leading" }}>Ada Lovelace</txt
          >
        </hstack>
        <hstack spacing={12}>
          <txt color="secondary">Occupation</txt>
          <txt
            testid="guide-job"
            alignmentguide={{ id: "--value", at: "leading" }}>Mathematician</txt
          >
        </hstack>
      </vstack>
      <txt width={200} height={44} background="mint">200 by 44 points</txt>
      <txt linebox={32} background="yellow">One line, 32 points tall</txt>
      <txt fixedsize layoutpriority={1} background="green"
        >Keeps its ideal size</txt
      >
      <hstack spacing={8}>
        <txt shrink={false} background="orange">Never wraps</txt>
        <txt grow background="brown">Takes the rest of the row</txt>
      </hstack>
      <hstack spacing={8}>
        <txt basis={80} background="gray">Starts at 80 points</txt>
        <txt grow background="brown">Grows into the rest</txt>
      </hstack>
      <hstack grid gridcolumns="1fr 1fr" columngap={8} rowgap={8}>
        <txt gridcolumnstart={1} gridcolumnend={3} background="blue"
          >Spans both columns</txt
        >
        <txt gridrowstart={2} gridrowend={3} justifyself="end" background="pink"
          >Ends its cell</txt
        >
      </hstack>
      <txt
        maxwidth="infinity"
        framealignment="leading"
        padding={8}
        background="teal">Fills the width</txt
      >
      <txt
        minwidth={80}
        idealwidth={160}
        maxwidth={240}
        minheight={32}
        idealheight={44}
        maxheight={60}
        background="cyan">Flexible frame</txt
      >
      <roundedrectangle fill="indigo" aspectratio={16 / 9} maxwidth={200} />
      <scrollview
        axes="horizontal"
        snap="view"
        indicators={false}
        safeareapadding={{ horizontal: 16 }}
        contentmargins={{ vertical: 8 }}
      >
        <hstack spacing={12}>
          {#each pages as color (color)}
            <roundedrectangle
              fill={color}
              height={80}
              cornerradius={16}
              containerrelativeframe={{ fraction: 0.8 }}
            />
          {/each}
        </hstack>
      </scrollview>
      <zstack>
        <circleshape
          fill="red"
          width={60}
          height={60}
          offset={{ x: -15 }}
          zindex={1}
        />
        <circleshape fill="blue" width={60} height={60} offset={{ x: 15 }} />
      </zstack>
      <hstack>
        <toggle checked={hidden} onchange={(next) => (hidden = next)}>
          Hide the badge
        </toggle>
        <txt
          {hidden}
          color="white"
          background="red"
          padding={{ horizontal: 8, vertical: 2 }}
          clipshape="capsule">Badge</txt
        >
      </hstack>
      <hstack>
        <toggle checked={removed} onchange={(next) => (removed = next)}>
          Remove the badge
        </toggle>
        <txt
          {removed}
          color="white"
          background="blue"
          padding={{ horizontal: 8, vertical: 2 }}
          clipshape="capsule">Badge</txt
        >
      </hstack>
    </vstack>
  </scrollview>
</zstack>

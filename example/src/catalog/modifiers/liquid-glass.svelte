<script lang="ts">
  let expanded = $state(false);
</script>

<vstack spacing={24} maxheight="infinity" framealignment="top">
  <imageview
    name="Logo"
    fit="fill"
    maxwidth="infinity"
    height={160}
    clipped
    backgroundextensioneffect
    label="Svelte Native logo"
  />
  <zstack
    padding={32}
    background={{
      linear: ["teal", "indigo"],
      start: "topLeading",
      end: "bottomTrailing",
    }}
    radius={24}
  >
    <ios:glass-effect spacing={20}>
      <hstack spacing={20}>
        <button onclick={() => (expanded = !expanded)}>
          <sn-icon
            name="sf:paintbrush.fill"
            font="title"
            width={56}
            height={56}
            glasseffect={{ interactive: true }}
            glassid="brush"
          />
        </button>
        {#if expanded}
          <sn-icon
            name="sf:eraser.fill"
            font="title"
            width={56}
            height={56}
            glasseffect
            glassid="eraser"
          />
          <sn-icon
            name="sf:scissors"
            font="title"
            width={56}
            height={56}
            glasseffect="clear"
            glassunion="tools"
          />
          <sn-icon
            name="sf:ruler"
            font="title"
            width={56}
            height={56}
            glasseffect="clear"
            glassunion="tools"
          />
        {/if}
      </hstack>
    </ios:glass-effect>
  </zstack>
</vstack>

<script lang="ts">
  let expanded = $state(false);
</script>

<vstack spacing={24} maxheight="infinity" framealignment="top">
  <img
    src="asset:Logo"
    fit="fill"
    maxwidth="infinity"
    height={160}
    clipped
    ios:background-extension-effect
    alt="Svelte Native logo"
  />
  <vstack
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
            ios:glass-effect={{ interactive: true }}
            ios:glass-id="brush"
          />
        </button>
        {#if expanded}
          <sn-icon
            name="sf:eraser.fill"
            font="title"
            width={56}
            height={56}
            ios:glass-effect
            ios:glass-id="eraser"
          />
          <sn-icon
            name="sf:scissors"
            font="title"
            width={56}
            height={56}
            ios:glass-effect="clear"
            ios:glass-union="tools"
          />
          <sn-icon
            name="sf:ruler"
            font="title"
            width={56}
            height={56}
            ios:glass-effect="clear"
            ios:glass-union="tools"
          />
        {/if}
      </hstack>
    </ios:glass-effect>
  </vstack>
</vstack>

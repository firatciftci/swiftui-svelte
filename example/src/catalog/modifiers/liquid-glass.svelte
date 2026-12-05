<script lang="ts">
  let expanded = $state(false);
</script>

<div class="flex flex-col items-center gap-6 size-full">
  <img
    src="asset:Logo"
    class="w-full"
    fit="fill"
    height={160}
    clipped
    ios:background-extension-effect
    alt="Svelte Native logo"
  />
  <div
    class="flex flex-col items-center gap-0.5 w-fit p-8"
    background={{
      linear: ["teal", "indigo"],
      start: "topLeading",
      end: "bottomTrailing",
    }}
    radius={24}
  >
    <ios:glass-effect spacing={20}>
      <div class="flex items-center gap-5 w-fit">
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
      </div>
    </ios:glass-effect>
  </div>
</div>

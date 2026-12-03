<div class="overflow-y-auto">
  <vstack testid="shader-demos" spacing={24} padding>
    <vstack spacing={8}>
      <img
        testid="duotone-logo"
        src="asset:Logo"
        fit="fit"
        height={120}
        ios:shader={{
          function: "duotone",
          arguments: [{ color: "#1a0a3d" }, { color: "#00ff00" }],
        }}
        alt="Svelte Native logo in duotone"
      />
      <p font="caption" color="secondary">Color shader: duotone</p>
    </vstack>
    <vstack spacing={8}>
      <p
        font="largeTitle"
        weight="bold"
        padding={{ vertical: 12 }}
        ios:shader={{
          function: "wave",
          type: "distortion",
          arguments: ["time", 6],
          maxSampleOffset: { width: 0, height: 6 },
        }}
      >
        Waving text
      </p>
      <p font="caption" color="secondary">
        Distortion shader: a wave that moves over time
      </p>
    </vstack>
    <vstack spacing={8}>
      <img
        src="asset:Logo"
        fit="fit"
        height={120}
        ios:shader={{ function: "pixelate", type: "layer", arguments: [8] }}
        alt="Svelte Native logo, pixelated"
      />
      <p font="caption" color="secondary">Layer shader: pixelate</p>
    </vstack>
  </vstack>
</div>

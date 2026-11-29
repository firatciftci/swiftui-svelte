<scrollview>
  <vstack spacing={24} padding>
    <vstack spacing={8}>
      <imageview
        testid="duotone-logo"
        name="Logo"
        fit="fit"
        height={120}
        shader={{
          function: "duotone",
          arguments: [{ color: "#1a0a3d" }, { color: "#00ff00" }],
        }}
        label="swiftui-svelte logo in duotone"
      />
      <txt font="caption" color="secondary">Color shader: duotone</txt>
    </vstack>
    <vstack spacing={8}>
      <txt
        font="largeTitle"
        weight="bold"
        padding={{ vertical: 12 }}
        shader={{
          function: "wave",
          type: "distortion",
          arguments: ["time", 6],
          maxSampleOffset: { width: 0, height: 6 },
        }}>Waving text</txt
      >
      <txt font="caption" color="secondary"
        >Distortion shader: a wave that moves over time</txt
      >
    </vstack>
    <vstack spacing={8}>
      <imageview
        name="Logo"
        fit="fit"
        height={120}
        shader={{ function: "pixelate", type: "layer", arguments: [8] }}
        label="swiftui-svelte logo, pixelated"
      />
      <txt font="caption" color="secondary">Layer shader: pixelate</txt>
    </vstack>
  </vstack>
</scrollview>

<scrollview>
  <vstack spacing={16} padding>
    <txt
      font="title"
      weight="bold"
      color={{ linear: ["pink", "purple"], start: "leading", end: "trailing" }}
    >
      Gradient text
    </txt>
    <txt
      padding
      background="yellow"
      radius={8}
      border={{ color: "orange", width: 2 }}>Bordered</txt
    >
    <txt
      padding
      background="systemBackground"
      radius={12}
      shadow={{ color: "#00000033", radius: 8, y: 4 }}>Shadow</txt
    >
    <hstack spacing={16}>
      <txt padding background="yellow" radius={16} cornerstyle="continuous"
        >Continuous</txt
      >
      <txt padding background="yellow" radius={16} cornerstyle="circular"
        >Circular</txt
      >
    </hstack>
    <hstack spacing={16}>
      <txt opacity={0.4}>Faded</txt>
      <txt blur={2}>Blurred</txt>
    </hstack>
    <hstack spacing={8} font="subheadline">
      <txt padding={8} background="orange" radius={8} brightness={0.3}
        >Brighter</txt
      >
      <txt padding={8} background="orange" radius={8} lighten={0.125}
        >Lightened</txt
      >
      <txt padding={8} background="orange" radius={8} colormultiply="blue"
        >Tinted</txt
      >
      <txt
        padding={8}
        background="white"
        radius={8}
        blendmode="multiply"
        color="red">Multiplied</txt
      >
    </hstack>
    <hstack spacing={12} alignment="top">
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
        />
        <txt font="caption2">Original</txt>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          grayscale
        />
        <txt font="caption2">Grayscale</txt>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          saturation={1.8}
        />
        <txt font="caption2">Saturated</txt>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          contrast={0.5}
        />
        <txt font="caption2">Low contrast</txt>
      </vstack>
    </hstack>
    <hstack spacing={12} alignment="top">
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          huerotation={120}
        />
        <txt font="caption2">Hue +120°</txt>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          colorinvert
        />
        <txt font="caption2">Inverted</txt>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          luminancetoalpha
        />
        <txt font="caption2">Luminance</txt>
      </vstack>
    </hstack>
    <hstack
      spacing={16}
      padding
      background="secondarySystemBackground"
      radius={12}
      hovered={{ lighten: 0.125 }}
    >
      <txt>Lightened on hover</txt>
      <rectangle
        fill="clear"
        radius={12}
        boxshadow={{
          inset: true,
          y: 2,
          blur: 6,
          color: "light-dark(#00000026, #00000080)",
        }}
      />
    </hstack>
    <txt
      padding
      background="white"
      radius={12}
      boxshadow={[
        { y: 4, blur: 6, spread: -1, color: "#0000001a" },
        { y: 2, blur: 4, spread: -2, color: "#0000001a" },
      ]}>Two-layer box shadow</txt
    >
    <txt ring={{ width: 2, color: "orange" }} radius={8} padding={8}>Ringed</txt
    >
    <zstack drawinggroup width={160} height={60}>
      {#each Array.from({ length: 24 }, (_, index) => index) as index (index)}
        <circleshape
          fill="purple"
          opacity={0.15}
          width={30}
          height={30}
          offset={{ x: index * 5 - 58, y: Math.sin(index / 3) * 14 }}
        />
      {/each}
    </zstack>
    <hstack spacing={12}>
      <zstack
        drawinggroup
        width={50}
        height={50}
        alignment="leading"
        background="green"
        testid="clipped-group"
      >
        <rectangle width={40} height={40} fill="red" offset={{ x: 30, y: 0 }} />
      </zstack>
      <txt font="footnote" color="secondary"
        >A drawing group cuts off what's outside its frame</txt
      >
    </hstack>
    <txt compositinggroup opacity={0.5}>
      <txt color="red">Grouped</txt> <txt color="blue">spans</txt>
    </txt>
    <button variant="prominent" tint="green" controlsize="large">
      Large green button
    </button>
  </vstack>
</scrollview>

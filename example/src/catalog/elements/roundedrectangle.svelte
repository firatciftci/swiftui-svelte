<div class="flex flex-col items-center gap-4 w-fit">
  <roundedrectangle
    cornerradius={16}
    fill="secondarySystemBackground"
    stroke="separator"
    linewidth={2}
    width={160}
    height={100}
  />
  <roundedrectangle
    testid="mesh-rectangle"
    aria-label="Mesh gradient"
    cornerradius={16}
    fill={{
      mesh: [
        "#ff3b30",
        "#ff9500",
        "#ffcc00",
        "#af52de",
        "#ffffff",
        "#34c759",
        "#5856d6",
        "#007aff",
        "#5ac8fa",
      ],
      width: 3,
      points: [
        [0, 0],
        [0.5, 0],
        [1, 0],
        [0, 0.5],
        [0.65, 0.35],
        [1, 0.5],
        [0, 1],
        [0.5, 1],
        [1, 1],
      ],
    }}
    width={160}
    height={100}
  />
</div>

<hstack spacing={16}>
  <imageview
    name="Logo"
    fit="fit"
    width={64}
    height={64}
    label="swiftui-svelte logo"
  />
  <imageview
    file="logo-mono.png"
    fit="fit"
    width={64}
    height={64}
    renderingmode="template"
    color="teal"
    decorative
  />
  <imageview
    file="logo-mono.png"
    downsample={16}
    testid="downsampled-logo"
    label="Downsampled logo"
  />
</hstack>

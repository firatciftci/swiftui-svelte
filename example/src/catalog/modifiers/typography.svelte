<vstack alignment="leading" spacing={8} padding>
  <txt font="largeTitle">Large title</txt>
  <txt font="headline" weight="black">Black headline</txt>
  <txt size={28} design="rounded">Rounded at 28 points</txt>
  <txt font="callout" design="monospaced">let monospaced = true</txt>
  <txt design="serif" weight="light">Light serif</txt>
  <txt fontname="Georgia-Bold" size={24}>Georgia Bold at 24 points</txt>
  <txt fontname="Georgia" font="body" italic
    >Georgia italic, scaled with Dynamic Type</txt
  >
  <txt fontname="Georgia" size={24} weight="bold"
    >Georgia family, weight bold</txt
  >
  <txt fontname="Georgia" size={20} fontfallbacks={["GeezaPro"]}
    >Georgia with a fallback: مرحبا</txt
  >
  <txt font="caption" weight="semibold" color="secondary" textcase="uppercase"
    >Section label in capitals</txt
  >
  <txt textcase="capitalize">every word starts with a capital</txt>
  <vstack alignment="leading" spacing={4} textcase="lowercase">
    <txt>LOWERCASE FROM THE STACK</txt>
    <txt textcase="none">Except This One</txt>
  </vstack>
  <hstack spacing={16}>
    <labelview title="Small" symbol="star.fill" imagescale="small" />
    <labelview title="Medium" symbol="star.fill" />
    <labelview title="Large" symbol="star.fill" imagescale="large" />
  </hstack>
</vstack>

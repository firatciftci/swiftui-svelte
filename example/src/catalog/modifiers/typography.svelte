<div class="flex flex-col items-start gap-2 w-fit p-4">
  <p font="largeTitle">Large title</p>
  <p font="headline" weight="black">Black headline</p>
  <p testid="fixed-rounded" size={28} design="rounded">Rounded at 28 points</p>
  <p font="callout" design="monospaced">let monospaced = true</p>
  <p design="serif" weight="light">Light serif</p>
  <p testid="fixed-georgia" fontname="Georgia-Bold" size={24}>
    Georgia Bold at 24 points
  </p>
  <p fontname="Georgia" font="body" italic>
    Georgia italic, scaled with Dynamic Type
  </p>
  <p fontname="Georgia" font="title2" size={24} weight="bold">
    Georgia family, weight bold
  </p>
  <p fontname="Georgia" font="title3" size={20} fontfallbacks={["GeezaPro"]}>
    Georgia with a fallback: مرحبا
  </p>
  <p font="caption" weight="semibold" color="secondary" textcase="uppercase">
    Section label in capitals
  </p>
  <p textcase="capitalize">every word starts with a capital</p>
  <div class="flex flex-col items-start gap-1 w-fit" textcase="lowercase">
    <p>LOWERCASE FROM THE STACK</p>
    <p textcase="none">Except This One</p>
  </div>
  <div class="flex items-center gap-4 w-fit">
    <sn-label title="Small" icon="sf:star.fill" ios:image-scale="small" />
    <sn-label title="Medium" icon="sf:star.fill" />
    <sn-label title="Large" icon="sf:star.fill" ios:image-scale="large" />
  </div>
</div>

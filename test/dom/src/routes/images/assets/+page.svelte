<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Image assets";

  const names = ["asset:Logo", "logo-mono.png", "asset:Missing"];
  const hostile = [
    "asset:../Logo",
    "asset:..%2fLogo",
    "asset:Logo.imageset/logo@2x.png",
    "asset:../Resources/logo-mono.png",
    "asset:/etc/passwd",
    "asset:javascript:alert(1)",
    "asset:data:image/png;base64,AAAA",
    "asset:__proto__",
    "asset:constructor",
    `asset:${"Logo".repeat(5000)}`,
  ];
  const outside = [
    "../Resources/logo-mono.png",
    "..%2fResources%2flogo-mono.png",
    "/logo-mono.png",
    "Resources/logo-mono.png",
  ];
  let index = $state(0);
</script>

<div class="flex flex-col gap-2">
  <div class="flex items-center gap-2">
    <img testid="asset" src="asset:Logo" alt="Logo" />
    <img testid="bundled" src="logo-mono.png" alt="Mono logo" />
    <img
      testid="tile"
      src="asset:Logo"
      fit="tile"
      width={64}
      height={64}
      alt="Tiled logo"
    />
    <img
      testid="dynamic"
      src={names[index]}
      width={32}
      height={32}
      alt="Dynamic"
    />
  </div>
  <button type="button" onclick={() => (index = (index + 1) % names.length)}>
    Next image
  </button>
  <sn-label testid="label" title="Labeled" src="asset:Logo"></sn-label>
  <img testid="remote" src="https://invalid.example/logo.png" alt="" />
  <img testid="relative" src="teapot.png" alt="" />
  {#each hostile as name, position (position)}
    <img testid="hostile-{position}" src={name} alt="" />
  {/each}
  {#each outside as name, position (position)}
    <img testid="outside-{position}" src={name} alt="" />
  {/each}
</div>

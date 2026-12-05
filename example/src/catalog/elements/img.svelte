<script lang="ts">
  const swatch =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR42mP4b8eAFTEMLQkAN1lPQb7z0+8AAAAASUVORK5CYII=";
  const rows = Array.from({ length: 30 }, (_, index) => index + 1);
  let status = $state("Loading");
  let errors = $state(0);
  let loads = $state(0);
  let remoteFailed = $state(false);
</script>

<form>
  <p testid="image-errors">Errors: {errors}</p>
  <p testid="image-loads">Loads: {loads}</p>
  <p>{status}</p>
  <div class="flex items-center gap-4 w-fit">
    <img src="asset:Logo" width={64} height={64} alt="Svelte Native logo" />
    <img
      src="logo-mono.png"
      width={64}
      height={64}
      renderingmode="template"
      color="teal"
      alt=""
    />
    <img
      testid="downsampled-logo"
      src="logo-mono.png"
      downsample={16}
      alt="Downsampled logo"
    />
  </div>
  <img
    src={swatch}
    width={44}
    height={44}
    loading="lazy"
    onload={() => (loads += 1)}
    alt="Orange swatch"
  />
  <img
    src=""
    width={60}
    height={60}
    onerror={(event) => {
      status = event.message;
      errors += 1;
    }}
    alt="Missing"
  />
  <img
    src={swatch}
    width={64}
    height={64}
    class="bg-gray-300"
    alt="Swatch over a gray placeholder"
  />
  <img
    src="https://invalid.example/logo.png"
    width={64}
    height={64}
    class="bg-gray-300"
    onerror={() => (remoteFailed = true)}
    alt="Remote logo"
  />
  {#if remoteFailed}
    <p>The remote logo failed to load.</p>
  {/if}
  {#each rows as row (row)}
    <p>Row {row}</p>
  {/each}
</form>

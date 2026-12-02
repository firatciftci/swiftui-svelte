<script lang="ts">
  const swatch =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR42mP4b8eAFTEMLQkAN1lPQb7z0+8AAAAASUVORK5CYII=";
  let status = $state("Loading");
  let errors = $state(0);
</script>

<form>
  <img asset="Logo" width={64} height={64} alt="Svelte Native logo" />
  <img
    src="logo-mono.png"
    width={64}
    height={64}
    renderingmode="template"
    color="teal"
    alt=""
  />
  <img
    src="logo-mono.png"
    downsample={16}
    width={64}
    height={64}
    alt="Downsampled logo"
  />
  <img
    src={swatch}
    width={60}
    height={60}
    loading="lazy"
    onload={() => {
      if (status === "Loading") status = "Loaded";
    }}
    onerror={() => (errors += 1)}
    alt="Swatch"
  />
  <img
    src=""
    width={60}
    height={60}
    onerror={(message: string) => {
      status = message;
      errors += 1;
    }}
    alt="Missing"
  />
  <p>{status}</p>
  <p>errors: {errors}</p>
</form>

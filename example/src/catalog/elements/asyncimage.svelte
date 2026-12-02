<script lang="ts">
  const swatch =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR42mP4b8eAFTEMLQkAN1lPQb7z0+8AAAAASUVORK5CYII=";
  const rows = Array.from({ length: 40 }, (_, index) => index + 1);
  let status = $state("Loading");
  let errors = $state(0);
  let loads = $state(0);
</script>

<vstack spacing={0}>
  <hstack spacing={16} padding>
    <txt testid="image-errors" font="caption" color="secondary"
      >Errors: {errors}</txt
    >
    <txt testid="image-loads" font="caption" color="secondary"
      >Loads: {loads}</txt
    >
  </hstack>
  <sn-list>
    <vstack spacing={8}>
      <asyncimage
        src="https://github.com/sveltejs.png"
        label="Svelte logo"
        cache="memory"
        downsample={120}
        fit="fill"
        width={120}
        height={120}
        radius={24}
        onload={() => (status = "Loaded")}
        onerror={(message) => (status = message)}
      />
      <txt font="caption" color="secondary">{status}</txt>
      <asyncimage src="" width={60} height={60} onerror={() => (errors += 1)}>
        <failure>
          <sn-icon
            testid="image-failure"
            name="sf:photo.badge.exclamationmark"
            label="No image"
          />
        </failure>
      </asyncimage>
    </vstack>
    <asyncimage
      testid="swatch"
      src={swatch}
      label="Orange swatch"
      width={44}
      height={44}
      onload={() => (loads += 1)}
    />
    {#each rows as row (row)}
      <txt>Row {row}</txt>
    {/each}
  </sn-list>
</vstack>

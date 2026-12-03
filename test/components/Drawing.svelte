<script lang="ts">
  const {
    location,
    label,
    labelledby,
    titled = false,
  }: {
    location: string;
    label?: string;
    labelledby?: string;
    titled?: boolean;
  } = $props();
</script>

<svg
  role="img"
  data-loc={location}
  aria-label={label}
  aria-labelledby={labelledby}
>
  {#if titled}<title>Chart</title>{/if}
  <path d="M0 0" />
</svg>

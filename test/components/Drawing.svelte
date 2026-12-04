<script lang="ts">
  const {
    location,
    label,
    labelledby,
    titled = false,
    role = "img",
    clickable = false,
  }: {
    location: string;
    label?: string;
    labelledby?: string;
    titled?: boolean;
    role?: "img" | "button" | "heading";
    clickable?: boolean;
  } = $props();
</script>

{#if !clickable}
  <svg
    {role}
    data-loc={location}
    aria-label={label}
    aria-labelledby={labelledby}
  >
    {#if titled}<title>Chart</title>{/if}
    <path d="M0 0" />
  </svg>
{:else}
  <svg
    data-loc={location}
    aria-label={label}
    aria-labelledby={labelledby}
    onclick={() => {}}
  >
    <path d="M0 0" />
  </svg>
{/if}

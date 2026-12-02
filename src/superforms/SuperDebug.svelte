<script lang="ts">
  const {
    data,
    label = "",
    display = true,
  }: { data: unknown; label?: string; display?: boolean } = $props();

  const json = $derived(JSON.stringify(data, null, 2));
</script>

{#if display}
  <vstack alignment="leading" spacing={4}>
    {#if label !== ""}
      <p font="caption" weight="semibold">{label}</p>
    {/if}
    <scrollview axes="horizontal">
      <p font="caption" design="monospaced" whitespace="pre" selectable>
        {json}
      </p>
    </scrollview>
  </vstack>
{/if}

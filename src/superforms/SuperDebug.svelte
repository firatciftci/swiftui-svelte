<script lang="ts">
  const {
    data,
    label = "",
    display = true,
  }: { data: unknown; label?: string; display?: boolean } = $props();

  const json = $derived(JSON.stringify(data, null, 2));
</script>

{#if display}
  <div
    style="display:flex;flex-direction:column;align-items:flex-start;gap:4px;width:100%"
  >
    {#if label !== ""}
      <p font="caption" weight="semibold">{label}</p>
    {/if}
    <div style="overflow-x: auto; align-self: stretch">
      <p font="caption" design="monospaced" whitespace="pre" selectable>
        {json}
      </p>
    </div>
  </div>
{/if}

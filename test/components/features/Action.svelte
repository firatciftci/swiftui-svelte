<script lang="ts">
  let label = $state("");

  function mark(_node: unknown, text: string): { destroy: () => void } {
    label = text;
    return { destroy: () => {} };
  }
</script>

<p testid="action" use:mark={"marked"}>{label}</p>

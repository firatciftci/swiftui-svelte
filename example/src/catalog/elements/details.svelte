<script lang="ts">
  let open = $state(false);
  let expanded = $state(true);
</script>

<form>
  <details bind:open>
    <summary>Advanced</summary>
    <p>Shown when the details are open.</p>
  </details>
  <details open={expanded} ontoggle={(next: boolean) => (expanded = next)}>
    <summary>Notes</summary>
    <p>Expanded: {expanded}</p>
  </details>
  <p>Open: {open}</p>
</form>

<script lang="ts">
  const { label = "Taps" }: { label?: string } = $props();
  let count = $state(0);
  let taps = $state(0);
  let name = $state("");
</script>

<vstack>
  <p testid="title">{label}: {count}</p>
  <button onclick={() => count++}><p>Add</p></button>
  <vstack testid="area" onclick={() => taps++} />
  <p>Tapped {taps}</p>
  <p>Same</p>
  <p>Same</p>
  <input
    testid="name"
    value={name}
    oninput={(event) => (name = event.currentTarget.value)}
  />
  <p>Hello, {name}</p>
</vstack>

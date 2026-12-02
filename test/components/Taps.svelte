<script lang="ts">
  const { label = "Taps" }: { label?: string } = $props();
  let count = $state(0);
  let taps = $state(0);
  let name = $state("");
</script>

<vstack>
  <txt testid="title">{label}: {count}</txt>
  <button onclick={() => count++}><txt>Add</txt></button>
  <vstack testid="area" ontap={() => taps++} />
  <txt>Tapped {taps}</txt>
  <txt>Same</txt>
  <txt>Same</txt>
  <textfield testid="name" value={name} oninput={(value) => (name = value)} />
  <txt>Hello, {name}</txt>
</vstack>

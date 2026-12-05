<script lang="ts">
  const { label = "Taps" }: { label?: string } = $props();
  let count = $state(0);
  let taps = $state(0);
  let name = $state("");
</script>

<div>
  <p testid="title">{label}: {count}</p>
  <button onclick={() => count++}><p>Add</p></button>
  <div
    class="flex flex-col items-center gap-0.5 w-fit"
    testid="area"
    onclick={() => taps++}
  ></div>
  <p>Tapped {taps}</p>
  <p>Same</p>
  <p>Same</p>
  <input
    testid="name"
    value={name}
    oninput={(event) => (name = event.currentTarget.value)}
  />
  <p>Hello, {name}</p>
</div>

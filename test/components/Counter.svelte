<script lang="ts">
  let count = $state(0);
  let name = $state("");
</script>

<vstack spacing={8}>
  <p font="headline">Count: {count}</p>
  <button onclick={() => count++}>Increment</button>
  <input value={name} oninput={(event) => (name = event.currentTarget.value)} />
  {#if name !== ""}
    <p>Hello, {name}!</p>
  {/if}
</vstack>

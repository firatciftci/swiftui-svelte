<script lang="ts">
  const visits = Number(localStorage.getItem("visits") ?? "0");
  $effect(() => {
    localStorage.setItem("visits", String(visits + 1));
  });
</script>

<txt>Visit {visits + 1}</txt>

<script lang="ts">
  function fail(): never {
    throw new Error("Page handler failed on purpose");
  }
</script>

<btn onclick={fail}>Fail</btn>

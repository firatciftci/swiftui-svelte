<script lang="ts">
  let vegetables = $state(["Carrots"]);
</script>

<sn-list>
  <sn-section header="Vegetables">
    {#each vegetables as vegetable (vegetable)}
      <p>{vegetable}</p>
    {/each}
    <sn-section-actions>
      <button
        onclick={() =>
          (vegetables = [...vegetables, `Vegetable ${vegetables.length + 1}`])}
      >
        <sn-label title="Add a vegetable" icon="sf:plus"></sn-label>
      </button>
    </sn-section-actions>
  </sn-section>
</sn-list>

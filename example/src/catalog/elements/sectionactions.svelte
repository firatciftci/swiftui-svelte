<script lang="ts">
  let vegetables = $state(["Carrots"]);
</script>

<list>
  <sectionview header="Vegetables">
    {#each vegetables as vegetable (vegetable)}
      <txt>{vegetable}</txt>
    {/each}
    <sectionactions>
      <btn
        onclick={() =>
          (vegetables = [...vegetables, `Vegetable ${vegetables.length + 1}`])}
      >
        <labelview title="Add a vegetable" symbol="plus"></labelview>
      </btn>
    </sectionactions>
  </sectionview>
</list>

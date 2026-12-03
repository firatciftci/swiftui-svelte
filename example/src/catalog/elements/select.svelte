<script lang="ts">
  let fruit = $state("apple");
  let sizes: Array<string> = $state(["m"]);
  let sort = $state<string | number>("name");
</script>

<form>
  <label>
    Fruit
    <select
      value={fruit}
      onchange={(event) => (fruit = String(event.currentTarget.value))}
    >
      <optgroup label="Pomes">
        <option value="apple">Apple</option>
        <option value="pear">Pear</option>
      </optgroup>
      <option value="plum" disabled>Plum (out of season)</option>
    </select>
  </label>
  <label>
    Sizes
    <select
      multiple
      value={sizes}
      onchange={(event) =>
        (sizes = event.currentTarget.selectedOptions.map((option) =>
          String(option.value),
        ))}
    >
      <option value="s">Small</option>
      <option value="m">Medium</option>
      <option value="l">Large</option>
    </select>
  </label>
  <label>
    Sort
    <select bind:value={sort} variant="segmented">
      <option value="name">Name</option>
      <option value="date">Date</option>
    </select>
  </label>
  <p>{fruit}, {sizes.join(", ")}, {sort}</p>
</form>

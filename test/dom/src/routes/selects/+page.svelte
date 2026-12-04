<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  type Variant =
    | "automatic"
    | "menu"
    | "segmented"
    | "wheel"
    | "inline"
    | "navigation";

  const screen = useScreen();
  screen.title = "Selects";

  let fruit = $state("apple");
  let sizes: Array<string> = $state(["m"]);
  let sort = $state<string | number>("name");
  let variant: Variant = $state("segmented");
  let shape = $state("circle");
  let locked = $state(false);
  let shapes = $state(["circle", "square", "star"]);
  const changes: Array<string> = $state([]);
  const hostile: unknown = "toString";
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
        (sizes = [...event.currentTarget.selectedOptions].map((option) =>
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
  <p testid="summary">{fruit}, {sizes.join(", ")}, {sort}</p>

  <label>
    Shape
    <select
      testid="shape"
      name="shape"
      bind:value={shape}
      {variant}
      disabled={locked}
      oninput={(event) => changes.push(`input ${event.currentTarget.value}`)}
      onchange={(event) => changes.push(`change ${event.currentTarget.value}`)}
    >
      {#each shapes as name (name)}
        <option value={name} disabled={name === "star"}>{name}</option>
      {/each}
    </select>
  </label>
  <p testid="shape-value">{shape}</p>
  <p testid="changes">{changes.join(", ")}</p>
  <button type="button" onclick={() => (shape = "square")}>Pick square</button>
  <button type="button" onclick={() => (locked = !locked)}>Lock</button>
  <button type="button" onclick={() => (shapes = [...shapes, "heart"])}
    >Add heart</button
  >
  {#each ["automatic", "menu", "segmented", "wheel", "inline", "navigation"] as const as name (name)}
    <button type="button" onclick={() => (variant = name)}>Use {name}</button>
  {/each}
  <button type="button" onclick={() => (variant = hostile as Variant)}
    >Use toString</button
  >
</form>

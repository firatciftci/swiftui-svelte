<script lang="ts">
  import { createForm } from "@tanstack/svelte-form";

  const form = createForm(() => ({
    defaultValues: { name: "" },
    validators: {
      onChange: ({ value }) =>
        value.name.length < 2 ? "Too short" : undefined,
    },
  }));
</script>

<form.Field name="name">
  {#snippet children(field)}
    <input
      testid="name"
      value={field.state.value}
      oninput={(event) => field.handleChange(event.currentTarget.value)}
    />
  {/snippet}
</form.Field>
<form.Subscribe selector={(state) => state.errors}>
  {#snippet children(errors)}
    <p testid="errors">{errors.join(", ")}</p>
  {/snippet}
</form.Subscribe>

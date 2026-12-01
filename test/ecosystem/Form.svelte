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
    <textfield
      testid="name"
      value={field.state.value}
      oninput={(value) => field.handleChange(value)}
    />
  {/snippet}
</form.Field>
<form.Subscribe selector={(state) => state.errors}>
  {#snippet children(errors)}
    <txt testid="errors">{errors.join(", ")}</txt>
  {/snippet}
</form.Subscribe>

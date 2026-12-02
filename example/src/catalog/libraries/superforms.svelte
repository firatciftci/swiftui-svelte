<script lang="ts">
  import SuperDebug, { defaults, superForm } from "sveltekit-superforms";
  import { zod } from "sveltekit-superforms/adapters/zod4";
  import { z } from "zod";

  const schema = z.object({
    name: z.string().min(2, "Enter at least 2 characters."),
    email: z.email("Enter a valid email address."),
  });

  const { form, errors, validateForm } = superForm(defaults(zod(schema)), {
    SPA: true,
    validators: zod(schema),
  });

  let created = $state("");

  async function createAccount() {
    const result = await validateForm({ update: true });
    created = result.valid ? result.data.name : "";
  }
</script>

<formview>
  <sn-section>
    <textfield
      placeholder="Name"
      bind:value={$form.name}
      testid="superforms-name"
    ></textfield>
    {#if $errors.name}
      <txt color="red" font="footnote">{$errors.name[0]}</txt>
    {/if}
    <textfield
      placeholder="Email"
      bind:value={$form.email}
      testid="superforms-email"
    ></textfield>
    {#if $errors.email}
      <txt color="red" font="footnote">{$errors.email[0]}</txt>
    {/if}
  </sn-section>
  <sn-section>
    <button onclick={createAccount}>Create account</button>
    {#if created !== ""}
      <txt>Account created for {created}.</txt>
    {/if}
  </sn-section>
  <sn-section>
    <SuperDebug data={$form} />
  </sn-section>
</formview>

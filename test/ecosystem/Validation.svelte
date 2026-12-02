<script lang="ts">
  import * as v from "valibot";

  const Email = v.pipe(v.string(), v.email("Enter an email address"));
  let value = $state("ada");
  const result = $derived(v.safeParse(Email, value));
</script>

<input testid="email" {value} oninput={(next) => (value = next)} />
<p testid="issue">{result.success ? "" : result.issues[0].message}</p>

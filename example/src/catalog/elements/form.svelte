<script lang="ts">
  let name = $state("");
  let submitted = $state("");
  let resets = $state(0);
  let notify = $state(false);
</script>

<form
  onsubmit={(data: Record<string, string | Array<string>>) => {
    submitted = JSON.stringify(data);
  }}
  onreset={() => {
    name = "";
    notify = false;
    resets += 1;
  }}
>
  <input
    name="name"
    placeholder="Name"
    required
    value={name}
    oninput={(value: string) => (name = value)}
  />
  <label
    ><input
      name="notify"
      type="checkbox"
      checked={notify}
      onchange={(next: boolean) => (notify = next)}
    />Notify me</label
  >
  <button type="submit">Submit</button>
  <button type="reset">Reset</button>
  <p>Submitted: {submitted}</p>
  <p>Resets: {resets}</p>
</form>

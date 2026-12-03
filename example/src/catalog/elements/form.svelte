<script lang="ts">
  let name = $state("");
  let submitted = $state("");
  let resets = $state(0);
  let notify = $state(false);
</script>

<form
  onsubmit={(event) => {
    submitted = JSON.stringify(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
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
    oninput={(event) => (name = event.currentTarget.value)}
  />
  <label
    ><input
      name="notify"
      type="checkbox"
      checked={notify}
      onchange={(event) => (notify = event.currentTarget.checked)}
    />Notify me</label
  >
  <button type="submit">Submit</button>
  <button type="reset">Reset</button>
  <p>Submitted: {submitted}</p>
  <p>Resets: {resets}</p>
</form>

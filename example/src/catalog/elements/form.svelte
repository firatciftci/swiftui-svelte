<script lang="ts">
  let name = $state("");
  let submitted = $state("");
  let resets = $state(0);
  let notify = $state(false);
  let taps = $state(0);
  let pair = $state("");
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
  <button type="button" onclick={() => (taps += 1)}>Tap</button>
  <p>Taps: {taps}</p>
  <div class="flex items-center gap-2 w-fit">
    <button type="button" onclick={() => (pair += "A")}>Left</button>
    <button type="button" onclick={() => (pair += "B")}>Right</button>
  </div>
  <p>Pair: {pair}</p>
  <p>Submitted: {submitted}</p>
  <p>Resets: {resets}</p>
</form>

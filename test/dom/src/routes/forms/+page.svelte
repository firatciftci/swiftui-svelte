<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Forms";

  let name = $state("");
  let submitted = $state("");
  let resets = $state(0);
  let notify = $state(false);
  let taps = $state(0);
  let pair = $state("");
  let width = $state(40);
  let wifi = $state(true);
  let locked = $state(false);
  let city = $state("");
  let entries = $state("");
  let quick = $state("");
  let skipped = $state("");
  let legendClicks = $state(0);
  let typed = $state("Ada");
  let picked = $state(0);
  let uploaded = $state("");

  function record(data: FormData): Record<string, string | Array<string>> {
    const result: Record<string, string | Array<string>> = {};
    for (const key of new Set(data.keys())) {
      const values = data.getAll(key).map(String);
      result[key] = values.length === 1 ? (values[0] ?? "") : values;
    }
    return result;
  }
</script>

<form
  testid="profile"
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
  <input name="kept" placeholder="Kept" bind:value={typed} />
  <p testid="typed">Typed: {typed}</p>
  <button type="submit">Submit</button>
  <button type="reset">Reset</button>
  <button type="button" onclick={() => (taps += 1)}>Tap</button>
  <p>Taps: {taps}</p>
  <div class="flex items-center gap-2 w-fit">
    <button type="button" onclick={() => (pair += "A")}>Left</button>
    <button type="button" onclick={() => (pair += "B")}>Right</button>
  </div>
  <p>Pair: {pair}</p>
  <p testid="submitted">Submitted: {submitted}</p>
  <p>Resets: {resets}</p>
</form>

<form
  testid="entries"
  onsubmit={(event) => {
    entries = JSON.stringify(record(new FormData(event.currentTarget)));
  }}
>
  <input name="name" value="Ada" />
  <input name="count" type="number" value={3} />
  <input name="price" type="number" step="any" value={12.5} />
  <input name="news" type="checkbox" checked />
  <input name="ads" type="checkbox" />
  <input name="tag" type="checkbox" value="a" checked />
  <input name="tag" type="checkbox" value="b" checked />
  <select name="fruit">
    <option value="apple">Apple</option>
    <option value="pear" selected>Pear</option>
  </select>
  <input value="unnamed" />
  <button>Send entries</button>
  <p testid="entries-data">{entries}</p>
</form>

<form
  testid="quick"
  onsubmit={(event) => {
    quick = JSON.stringify(record(new FormData(event.currentTarget)));
  }}
>
  <input name="q" value="figs" aria-label="Query" />
  <p testid="quick-data">{quick}</p>
</form>

<form
  testid="unchecked"
  novalidate
  onsubmit={(event) => {
    skipped = JSON.stringify(record(new FormData(event.currentTarget)));
  }}
>
  <input name="a" required aria-label="Unchecked" />
  <button>Send unchecked</button>
  <p testid="unchecked-data">{skipped}</p>
</form>

<form testid="address">
  <fieldset disabled={locked}>
    <legend
      ><label><input name="kept" type="checkbox" checked />Keep</label><button
        type="button"
        onclick={() => (legendClicks += 1)}>Legend button</button
      ></legend
    >
    <input
      placeholder="City"
      name="city"
      required
      value={city}
      oninput={(event) => (city = event.currentTarget.value)}
    />
    <a href="/forms#map">Map</a>
    <select name="region" variant="segmented" aria-label="Region">
      <option value="north">North</option>
      <option value="south">South</option>
    </select>
  </fieldset>
  <label
    ><input
      type="checkbox"
      checked={locked}
      onchange={(event) => (locked = event.currentTarget.checked)}
    />Lock the address</label
  >
  <p testid="legend-clicks">Legend clicks: {legendClicks}</p>
</form>

<form
  testid="upload"
  onsubmit={(event) => {
    const photo = new FormData(event.currentTarget).get("photo");
    uploaded = photo instanceof File ? photo.name : "";
  }}
>
  <label
    >Photo <input
      name="photo"
      type="file"
      accept="image/*"
      onchange={(event) => (picked = event.currentTarget.files?.length ?? 0)}
    /></label
  >
  <button>Upload</button>
  <p testid="upload-data">{picked} {uploaded}</p>
</form>

<form testid="rows">
  <label testid="width-row">Width <output>{width}</output></label>
  <input
    id="width"
    type="range"
    min={0}
    max={100}
    value={width}
    oninput={(event) => (width = event.currentTarget.valueAsNumber)}
  />
  <label for="wifi"
    ><input
      id="wifi"
      type="checkbox"
      checked={wifi}
      onchange={(event) => (wifi = event.currentTarget.checked)}
    />Wi-Fi</label
  >
  <label>Nickname <input placeholder="Your nickname" /></label>
  <label testid="version-row">Version <output>1.2</output></label>
  <p>
    Start <time datetime="2026-12-01T09:30:00Z" style="date" date="long"></time>
  </p>
  <p testid="wifi">Wi-Fi {wifi}</p>
  <button type="button" onclick={() => (width += 10)}>Widen</button>
  <button type="button" onclick={() => (typed = "Grace")}>Type Grace</button>
</form>

<script lang="ts">
  import { entries, forms } from "./events.ts";
</script>

<form
  testid="entries"
  onsubmit={(event) => {
    event.preventDefault();
    forms.push(event.currentTarget);
    const data = new FormData(event.currentTarget);
    entries.push(
      ...[...data].map(([name, value]) =>
        typeof value === "string" ? `${name}=${value}` : `${name}=file`,
      ),
    );
  }}
>
  <input testid="title" name="title" />
  <input testid="count" name="count" type="number" value={3} />
  <input testid="on" name="tags" type="checkbox" value="news" />
  <input testid="off" name="tags" type="checkbox" value="sports" />
  <input testid="plain" name="plain" type="checkbox" checked />
  <input name="size" type="radio" value="s" />
  <input name="size" type="radio" value="m" checked />
  <select testid="color" name="color" value="blue">
    <option value="red">Red</option>
    <option value="blue">Blue</option>
  </select>
  <select testid="days" name="days" multiple value={["mon", "wed"]}>
    <option value="mon">Mon</option>
    <option value="tue">Tue</option>
    <option value="wed">Wed</option>
  </select>
  <textarea testid="notes" name="notes" value="hi"></textarea>
  <input name="off" value="x" disabled />
  <fieldset disabled>
    <input name="fenced" value="x" />
  </fieldset>
  <input value="unnamed" />
  <button testid="save" name="action" value="save">Save</button>
  <button type="reset" name="reset" value="r">Reset</button>
</form>

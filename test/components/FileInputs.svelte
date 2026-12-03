<script lang="ts">
  import { entries, events } from "./events.ts";

  let bound = $state<FileList | null>(null);
</script>

<form
  testid="uploads"
  onsubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    entries.push(
      ...[...data].map(([name, value]) =>
        typeof value === "string"
          ? `${name}=${value}`
          : `${name}=file:${value.name}:${value.size}`,
      ),
    );
  }}
>
  <input
    testid="picker"
    name="upload"
    type="file"
    multiple
    onchange={(event) => {
      const { files, value } = event.currentTarget;
      events.push(
        `change ${value} ${Array.from(files, (file) => file.name).join(",")}`,
      );
    }}
    oncancel={() => events.push("cancel")}
  />
  <input testid="bound" name="bound" type="file" bind:files={bound} />
  <p testid="bound-names">
    {Array.from(bound ?? [], (file) => file.name).join(",")}
  </p>
  <input testid="disabled" type="file" disabled />
</form>

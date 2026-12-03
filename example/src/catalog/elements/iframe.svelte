<script lang="ts">
  const sources = ["html", "notes", "site"] as const;

  function page(title: string, heading: string, body: string): string {
    return `<!doctype html><meta name="viewport" content="width=device-width"><title>${title}</title><body style="font: -apple-system-body; margin: 16px"><h1>${heading}</h1><p>${body}</p></body>`;
  }

  const pages = {
    html: page(
      "Welcome",
      "Hello from HTML",
      "This page is a string of HTML in the Svelte component, shown in a native WebView.",
    ),
    notes: page(
      "Notes",
      "Release notes",
      "Switching the picker swaps the srcdoc attribute and loads the new page in place.",
    ),
  };
  const absoluteBase = `<base href="https://example.com/docs/"><p id="out"></p><script>document.getElementById("out").textContent = "Absolute base: " + document.baseURI;<\/script>`;
  const relativeBase = `<base href="/docs/"><p id="out"></p><script>document.getElementById("out").textContent = "Relative base: " + document.baseURI;<\/script>`;

  let source: (typeof sources)[number] = $state("html");
  let status = $state("Loading…");
</script>

<form>
  <select
    value={source}
    variant="segmented"
    onchange={(event) => {
      source =
        sources.find((name) => name === event.currentTarget.value) ?? source;
      status = "Loading…";
    }}
  >
    <option value="html">HTML</option>
    <option value="notes">Notes</option>
    <option value="site">example.com</option>
  </select>
  <p testid="iframe-status" font="footnote" color="secondary">{status}</p>
  <iframe
    height={240}
    srcdoc={source === "site" ? undefined : pages[source]}
    src={source === "site" ? "https://example.com" : undefined}
    onload={(event) =>
      (status = `Loaded “${event.currentTarget.contentDocument?.title ?? ""}”`)}
    onerror={(event) => (status = event.message)}
  ></iframe>
  <iframe srcdoc={absoluteBase} height={60}></iframe>
  <iframe srcdoc={relativeBase} height={60}></iframe>
</form>

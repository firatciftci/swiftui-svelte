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
      "Switching the picker swaps the html attribute, and the new page loads in place.",
    ),
  };

  let source: (typeof sources)[number] = $state("html");
  let status = $state("Loading…");
</script>

<vstack spacing={12} padding>
  <picker
    value={source}
    variant="segmented"
    onchange={(value) => {
      source = sources.find((name) => name === value) ?? source;
      status = "Loading…";
    }}
  >
    <choice value="html">HTML</choice>
    <choice value="notes">Notes</choice>
    <choice value="site">swift.org</choice>
  </picker>
  <txt testid="webpage-status" font="footnote" color="secondary">{status}</txt>
  <webpage
    testid="webpage"
    height={320}
    html={source === "site" ? undefined : pages[source]}
    src={source === "site" ? "https://www.swift.org" : undefined}
    onload={(loaded) => (status = `Loaded “${loaded.title}”`)}
    onerror={(message) => (status = message)}
  />
</vstack>

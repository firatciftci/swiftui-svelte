<script lang="ts">
  let loaded = $state("");
  let failed = $state("");
  const absoluteBase = `<base href="https://example.com/docs/"><p id="out"></p><script>document.getElementById("out").textContent = "Absolute base: " + document.baseURI;<\/script>`;
  const relativeBase = `<base href="/docs/"><p id="out"></p><script>document.getElementById("out").textContent = "Relative base: " + document.baseURI;<\/script>`;
</script>

<form>
  <iframe
    src="https://example.com"
    loading="lazy"
    height={200}
    onload={(page) => (loaded = page.title)}
    onerror={(message: string) => (failed = message)}
  ></iframe>
  <iframe srcdoc="<h1>Hello from srcdoc</h1>" height={120}></iframe>
  <iframe srcdoc={absoluteBase} height={60}></iframe>
  <iframe srcdoc={relativeBase} height={60}></iframe>
  <p>Loaded: {loaded}</p>
  <p>Failed: {failed}</p>
</form>

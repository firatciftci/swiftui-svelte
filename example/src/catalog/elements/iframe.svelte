<script lang="ts">
  let loaded = $state("");
  let failed = $state("");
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
  <p>Loaded: {loaded}</p>
  <p>Failed: {failed}</p>
</form>

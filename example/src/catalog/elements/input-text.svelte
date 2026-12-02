<script lang="ts">
  let email = $state("");
  let code = $state("");
  let bio = $state("");
  let saved = $state("");
  let secret = $state("");
  let search = $state("");
  let status = $state("");
</script>

<form onsubmit={() => (status = "Submitted")}>
  <input
    type="email"
    placeholder="Email"
    autocomplete="email"
    autocapitalize="none"
    autocorrect="off"
    enterkeyhint="next"
    value={email}
    oninput={(value: string) => (email = value)}
  />
  <input
    placeholder="Code"
    autocapitalize="characters"
    minlength={4}
    maxlength={4}
    value={code}
    oninput={(value: string) => (code = value.toUpperCase())}
  />
  <input
    placeholder="Secret"
    type="password"
    autocomplete="new-password"
    value={secret}
    oninput={(value: string) => (secret = value)}
  />
  <input
    type="search"
    placeholder="Search"
    enterkeyhint="search"
    value={search}
    oninput={(value: string) => (search = value)}
  />
  <input
    type="url"
    placeholder="Website"
    required
    pattern="https://.*"
    oninvalid={(message: string) => (status = message)}
  />
  <input
    placeholder="Bio"
    debounce={1000}
    value={bio}
    oninput={(value: string) => (bio = value)}
  />
  <button type="button" onclick={() => (saved = bio)}>Save bio</button>
  <p>Saved bio: {saved}</p>
  <button>Sign up</button>
  {#if status !== ""}
    <p>Status: {status}</p>
  {/if}
</form>

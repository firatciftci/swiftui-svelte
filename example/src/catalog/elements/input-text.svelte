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
    oninput={(event) => (email = event.currentTarget.value)}
  />
  <input
    placeholder="Code"
    autocapitalize="characters"
    minlength={4}
    maxlength={4}
    value={code}
    oninput={(event) => (code = event.currentTarget.value.toUpperCase())}
  />
  <input
    placeholder="Secret"
    type="password"
    autocomplete="new-password"
    value={secret}
    oninput={(event) => (secret = event.currentTarget.value)}
  />
  <input
    type="search"
    placeholder="Search"
    enterkeyhint="search"
    value={search}
    oninput={(event) => (search = event.currentTarget.value)}
  />
  <input
    type="url"
    placeholder="Website"
    required
    pattern="https://.*"
    oninvalid={(event) => (status = event.currentTarget.validationMessage)}
  />
  <input
    placeholder="Bio"
    debounce={1000}
    value={bio}
    oninput={(event) => (bio = event.currentTarget.value)}
  />
  <button type="button" onclick={() => (saved = bio)}>Save bio</button>
  <p>Saved bio: {saved}</p>
  <button>Sign up</button>
  {#if status !== ""}
    <p>Status: {status}</p>
  {/if}
</form>

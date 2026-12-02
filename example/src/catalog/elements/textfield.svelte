<script lang="ts">
  import type { PersonName } from "@sveltenative/swiftui";

  let email = $state("");
  let bio = $state("");
  let saved = $state("");
  let code = $state("");
  let price: number | null = $state(9.99);
  let rejected = $state("");
  let website: string | null = $state(null);
  let name: PersonName | null = $state(null);
</script>

<formview>
  <textfield
    placeholder="Email"
    keyboard="email"
    contenttype="email"
    autocapitalize="never"
    autocorrect={false}
    submitlabel="next"
    value={email}
    oninput={(value) => (email = value)}
  />
  <textfield
    placeholder="Code"
    autocapitalize="characters"
    value={code}
    oninput={(value) => (code = value.toUpperCase())}
  />
  <textfield
    placeholder="Styled placeholder"
    placeholdercolor="red"
    value=""
    oninput={() => {}}
  />
  <textfield
    placeholder="Bio"
    axis="vertical"
    lines={[2, 4]}
    debounce={1000}
    value={bio}
    oninput={(value) => (bio = value)}
  />
  <button onclick={() => (saved = bio)}>Save bio</button>
  <txt>Saved bio: {saved}</txt>
  <textfield
    testid="amount"
    placeholder="Price"
    format={{ currency: "USD" }}
    value={price}
    oninput={(value: number | null) => (price = value)}
    onreject={(text) => (rejected = text)}
  />
  {#if rejected !== ""}
    <txt>Not a price: {rejected}</txt>
  {/if}
  <textfield
    testid="website"
    placeholder="Website"
    format="url"
    bind:value={website}
  />
  <txt testid="website-value">Website: {website ?? "none"}</txt>
  <textfield
    testid="name"
    placeholder="Full name"
    format="name"
    bind:value={name}
  />
  <txt testid="name-value"
    >First: {name?.givenName ?? "none"}, last: {name?.familyName ?? "none"}</txt
  >
</formview>

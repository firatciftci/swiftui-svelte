<script lang="ts">
  let field: string | number | null = $state(null);
  let email = $state("");
  let password = $state("");
  let filter = $state("");
  let moves = $state(0);
  let last = $state("none");
</script>

<scrollview>
  <vstack spacing={16} padding alignment="leading">
    <txt font="headline">Sign up</txt>
    <vstack spacing={8} bind:focus={field}>
      <textfield
        testid="email-field"
        focusid="email"
        placeholder="Email"
        bind:value={email}
        onsubmit={() => (field = "password")}
      />
      <securefield
        testid="password-field"
        focusid="password"
        placeholder="Password"
        bind:value={password}
      />
    </vstack>
    <hstack spacing={12}>
      <button variant="bordered" onclick={() => (field = "email")}
        >Edit email</button
      >
      <button variant="bordered" onclick={() => (field = null)}>Done</button>
    </hstack>
    <txt testid="focus-result" font="caption" color="secondary"
      >Focused: {field ?? "none"}</txt
    >
    <txt font="headline">Following focus</txt>
    <vstack
      spacing={8}
      focus={null}
      onfocuschange={(value) => {
        moves += 1;
        last = String(value ?? "none");
      }}
    >
      <textfield
        testid="filter-field"
        focusid={1}
        placeholder="Filter"
        bind:value={filter}
      />
    </vstack>
    <txt testid="follow-result" font="caption" color="secondary"
      >Focus changes: {moves}, last: {last}</txt
    >
  </vstack>
</scrollview>

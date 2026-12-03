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
    <p font="headline">Sign up</p>
    <vstack spacing={8} bind:focus={field}>
      <input
        testid="email-field"
        focusid="email"
        placeholder="Email"
        bind:value={email}
        onchange={() => (field = "password")}
      />
      <input
        type="password"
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
    <p testid="focus-result" font="caption" color="secondary">
      Focused: {field ?? "none"}
    </p>
    <p font="headline">Following focus</p>
    <vstack
      spacing={8}
      focus={null}
      onfocuschange={({ detail: value }) => {
        moves += 1;
        last = String(value ?? "none");
      }}
    >
      <input
        testid="filter-field"
        focusid={1}
        placeholder="Filter"
        bind:value={filter}
      />
    </vstack>
    <p testid="follow-result" font="caption" color="secondary">
      Focus changes: {moves}, last: {last}
    </p>
  </vstack>
</scrollview>

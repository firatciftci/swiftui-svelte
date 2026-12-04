<script lang="ts">
  let field: string | number | null = $state(null);
  let email = $state("");
  let password = $state("");
  let filter = $state("");
  let moves = $state(0);
  let last = $state("none");
</script>

<div class="overflow-y-auto">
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
    <div class="flex items-center gap-3 w-fit">
      <button variant="bordered" onclick={() => (field = "email")}
        >Edit email</button
      >
      <button variant="bordered" onclick={() => (field = null)}>Done</button>
    </div>
    <p testid="focus-result" font="caption" color="secondary">
      Focused: {field ?? "none"}
    </p>
    <p font="headline">Following focus</p>
    <div
      focus={null}
      onfocusin={(event) => {
        moves += 1;
        last = event.target.getAttribute("focusid") ?? "none";
      }}
      onfocusout={() => {
        moves += 1;
        last = "none";
      }}
    >
      <input
        testid="filter-field"
        focusid={1}
        placeholder="Filter"
        bind:value={filter}
      />
    </div>
    <p testid="follow-result" font="caption" color="secondary">
      Focus changes: {moves}, last: {last}
    </p>
  </vstack>
</div>

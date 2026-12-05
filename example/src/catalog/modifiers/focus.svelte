<script lang="ts">
  let field: string | number | null = $state(null);
  let email = $state("");
  let password = $state("");
  let filter = $state("");
  let moves = $state(0);
  let last = $state("none");
</script>

<div class="overflow-y-auto">
  <div class="flex flex-col items-start gap-4 w-full p-4">
    <p font="headline">Sign up</p>
    <div
      class="flex flex-col items-center gap-2 self-stretch"
      bind:focus={field}
    >
      <input
        class="w-full"
        testid="email-field"
        focusid="email"
        placeholder="Email"
        bind:value={email}
        onchange={() => (field = "password")}
      />
      <input
        class="w-full"
        type="password"
        testid="password-field"
        focusid="password"
        placeholder="Password"
        bind:value={password}
      />
    </div>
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
      class="self-stretch"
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
  </div>
</div>

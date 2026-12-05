<script lang="ts">
  const plans = ["Free", "Pro", "Team"];

  let name = $state("");
  let email = $state("");
  let password = $state("");
  let plan = $state("Free");
  let wantsNewsletter = $state(false);
  let isAttempted = $state(false);
  let path: Array<string | number> = $state([]);

  const errors = $derived({
    name: name.trim() === "" ? "Enter your name." : null,
    email: isEmail(email)
      ? null
      : "Enter an email address like name@example.com.",
    password: password.length < 8 ? "Use at least 8 characters." : null,
  });
  const summary = $derived(
    `Plan: ${plan}. Newsletter: ${wantsNewsletter ? "on" : "off"}.`,
  );

  function isEmail(text: string): boolean {
    const [local = "", domain = "", ...rest] = text.split("@");
    return (
      rest.length === 0 &&
      /^\S+$/.test(local) &&
      /^\S+$/.test(domain) &&
      domain.slice(1, -1).includes(".")
    );
  }

  function submit(event: SubmitEvent): void {
    event.preventDefault();
    isAttempted = true;
    if (errors.name == null && errors.email == null && errors.password == null)
      path = ["done"];
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Sign up">
    <form novalidate onsubmit={submit}>
      <sn-section>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px; width: 100%"
        >
          <input
            style="align-self: stretch"
            testid="forms.name"
            placeholder="Name"
            autocomplete="name"
            autocorrect="off"
            bind:value={name}
          />
          {#if isAttempted && errors.name != null}
            <p testid="forms.name.error" font="footnote" color="red">
              {errors.name}
            </p>
          {/if}
        </div>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px; width: 100%"
        >
          <input
            style="align-self: stretch"
            type="email"
            testid="forms.email"
            placeholder="Email"
            autocomplete="email"
            autocapitalize="none"
            bind:value={email}
          />
          {#if isAttempted && errors.email != null}
            <p testid="forms.email.error" font="footnote" color="red">
              {errors.email}
            </p>
          {/if}
        </div>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px; width: 100%"
        >
          <input
            style="align-self: stretch"
            type="password"
            autocomplete="new-password"
            testid="forms.password"
            placeholder="Password"
            bind:value={password}
          />
          {#if isAttempted && errors.password != null}
            <p testid="forms.password.error" font="footnote" color="red">
              {errors.password}
            </p>
          {/if}
        </div>
      </sn-section>
      <sn-section header="Plan">
        <div
          style="display: flex; align-items: center; gap: 8px; width: fit-content"
        >
          {#each plans as option (option)}
            <button
              type="button"
              testid="forms.plan.{option.toLowerCase()}"
              aria-selected={option === plan}
              variant={option === plan ? "prominent" : "bordered"}
              onclick={() => (plan = option)}
            >
              {option}
            </button>
          {/each}
        </div>
        <label>
          Newsletter
          <input
            type="checkbox"
            switch
            testid="forms.newsletter"
            bind:checked={wantsNewsletter}
          />
        </label>
        <p testid="forms.summary">{summary}</p>
      </sn-section>
      <button type="submit" testid="forms.submit">Sign up</button>
    </form>
  </sn-screen>
  {#if path[0] === "done"}
    <sn-screen title="Done" backbuttonhidden>
      <div
        style="display: flex; flex-direction: column; align-items: center; gap: 8px; width: fit-content; padding: 16px"
      >
        <h1 testid="forms.done.title">Welcome, {name.trim()}!</h1>
        <p testid="forms.done.summary">{summary}</p>
        <button testid="forms.done.edit" onclick={() => (path = [])}>
          Edit
        </button>
      </div>
    </sn-screen>
  {/if}
</sn-stack>

<script lang="ts">
  const plans = ["Free", "Pro", "Team"];

  let name = $state("");
  let email = $state("");
  let password = $state("");
  let plan = $state("Free");
  let wantsNewsletter = $state(false);
  let isAttempted = $state(false);
  let isDone = $state(false);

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
    const domain = text.slice(text.indexOf("@") + 1);
    return /^[^@\s]+@[^@\s]+$/.test(text) && domain.slice(1, -1).includes(".");
  }

  function submit(): void {
    isAttempted = true;
    if (errors.name == null && errors.email == null && errors.password == null)
      isDone = true;
  }
</script>

<sn-stack>
  <sn-screen title={isDone ? "Done" : "Sign up"}>
    {#if isDone}
      <vstack spacing={8} padding>
        <h1 testid="forms.done.title">Welcome, {name.trim()}!</h1>
        <p testid="forms.done.summary">{summary}</p>
        <button testid="forms.done.edit" onclick={() => (isDone = false)}>
          Edit
        </button>
      </vstack>
    {:else}
      <form>
        <sn-section>
          <input
            testid="forms.name"
            autocomplete="name"
            autocorrect="off"
            placeholder="Name"
            bind:value={name}
          />
          {#if isAttempted && errors.name != null}
            <p testid="forms.name.error" color="red">{errors.name}</p>
          {/if}
          <input
            type="email"
            testid="forms.email"
            placeholder="Email"
            autocapitalize="none"
            bind:value={email}
          />
          {#if isAttempted && errors.email != null}
            <p testid="forms.email.error" color="red">{errors.email}</p>
          {/if}
          <input
            type="password"
            testid="forms.password"
            placeholder="Password"
            bind:value={password}
          />
          {#if isAttempted && errors.password != null}
            <p testid="forms.password.error" color="red">{errors.password}</p>
          {/if}
        </sn-section>
        <sn-section header="Plan">
          <hstack spacing={8}>
            {#each plans as option (option)}
              <button
                testid="forms.plan.{option.toLowerCase()}"
                a11ytraits={option === plan ? "selected" : []}
                variant={option === plan ? "prominent" : "bordered"}
                onclick={() => (plan = option)}
              >
                {option}
              </button>
            {/each}
          </hstack>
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
        <button testid="forms.submit" onclick={submit}>Sign up</button>
      </form>
    {/if}
  </sn-screen>
</sn-stack>

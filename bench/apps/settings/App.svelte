<script lang="ts">
  const themes = ["System", "Light", "Dark"];
  const defaults = {
    name: "Sam Rivera",
    isNotificationsOn: true,
    isDigestOn: false,
    theme: "System",
    textSize: 3,
    isSignedIn: true,
  };
  const stored = localStorage.getItem("settings");
  const initial: Partial<typeof defaults> =
    stored == null ? {} : JSON.parse(stored);

  const settings = $state({ ...defaults, ...initial });
  let isConfirming = $state(false);
  let path: Array<string | number> = $state([]);

  $effect(() => {
    localStorage.setItem("settings", JSON.stringify(settings));
  });

  function resize(step: number): void {
    settings.textSize = Math.min(5, Math.max(1, settings.textSize + step));
  }

  function signOut(): void {
    settings.isSignedIn = false;
    isConfirming = false;
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Settings">
    <div style="overflow-y: auto">
      <vstack alignment="leading" spacing={20} padding>
        <vstack alignment="leading" spacing={8}>
          <strong>Account</strong>
          <p testid="settings.account.state">
            {settings.isSignedIn ? "Signed in" : "Signed out"}
          </p>
          <button
            type="button"
            testid="settings.signout"
            onclick={() => (isConfirming = true)}
          >
            Sign out
          </button>
          {#if isConfirming}
            <hstack spacing={8}>
              <button
                type="button"
                testid="settings.signout.cancel"
                onclick={() => (isConfirming = false)}
              >
                Cancel
              </button>
              <button
                type="button"
                testid="settings.signout.confirm"
                variant="prominent"
                onclick={signOut}
              >
                Confirm
              </button>
            </hstack>
          {/if}
        </vstack>
        <vstack alignment="leading" spacing={8}>
          <button
            type="button"
            testid="settings.about"
            onclick={() => (path = ["about"])}
          >
            About
          </button>
        </vstack>
        <vstack alignment="leading" spacing={8}>
          <strong>Profile</strong>
          <input
            testid="settings.name"
            placeholder="Name"
            autocomplete="name"
            autocorrect="off"
            bind:value={settings.name}
          />
        </vstack>
        <vstack alignment="leading" spacing={8}>
          <strong>Notifications</strong>
          <label>
            Notifications
            <input
              type="checkbox"
              switch
              testid="settings.notifications"
              bind:checked={settings.isNotificationsOn}
            />
          </label>
          <label>
            Weekly digest
            <input
              type="checkbox"
              switch
              testid="settings.digest"
              bind:checked={settings.isDigestOn}
            />
          </label>
        </vstack>
        <vstack alignment="leading" spacing={8}>
          <strong>Appearance</strong>
          <hstack spacing={8}>
            {#each themes as option (option)}
              <button
                type="button"
                testid="settings.theme.{option.toLowerCase()}"
                aria-selected={option === settings.theme}
                variant={option === settings.theme ? "prominent" : "bordered"}
                onclick={() => (settings.theme = option)}
              >
                {option}
              </button>
            {/each}
          </hstack>
          <p testid="settings.theme.value">{settings.theme}</p>
        </vstack>
        <vstack alignment="leading" spacing={8}>
          <strong>Text size</strong>
          <hstack spacing={16}>
            <button
              type="button"
              testid="settings.textsize.decrement"
              variant="bordered"
              onclick={() => resize(-1)}
            >
              Smaller
            </button>
            <p testid="settings.textsize.value">{settings.textSize}</p>
            <button
              type="button"
              testid="settings.textsize.increment"
              variant="bordered"
              onclick={() => resize(1)}
            >
              Larger
            </button>
          </hstack>
        </vstack>
      </vstack>
    </div>
  </sn-screen>
  {#if path[0] === "about"}
    <sn-screen title="About" backbuttonhidden>
      <vstack alignment="leading" spacing={8} padding>
        <p testid="settings.about.version">Version 1.0 (1)</p>
        <button testid="settings.about.close" onclick={() => (path = [])}>
          Close
        </button>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>

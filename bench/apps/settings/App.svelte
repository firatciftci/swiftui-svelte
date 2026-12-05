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
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 20px; width: 100%; padding: 16px"
      >
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content"
        >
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
            <div
              style="display: flex; align-items: center; gap: 8px; width: fit-content"
            >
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
            </div>
          {/if}
        </div>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content"
        >
          <button
            type="button"
            testid="settings.about"
            onclick={() => (path = ["about"])}
          >
            About
          </button>
        </div>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; align-self: stretch"
        >
          <strong>Profile</strong>
          <input
            style="align-self: stretch"
            testid="settings.name"
            placeholder="Name"
            autocomplete="name"
            autocorrect="off"
            bind:value={settings.name}
          />
        </div>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; align-self: stretch"
        >
          <strong>Notifications</strong>
          <label style="align-self: stretch">
            Notifications
            <input
              type="checkbox"
              switch
              testid="settings.notifications"
              bind:checked={settings.isNotificationsOn}
            />
          </label>
          <label style="align-self: stretch">
            Weekly digest
            <input
              type="checkbox"
              switch
              testid="settings.digest"
              bind:checked={settings.isDigestOn}
            />
          </label>
        </div>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content"
        >
          <strong>Appearance</strong>
          <div
            style="display: flex; align-items: center; gap: 8px; width: fit-content"
          >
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
          </div>
          <p testid="settings.theme.value">{settings.theme}</p>
        </div>
        <div
          style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content"
        >
          <strong>Text size</strong>
          <div
            style="display: flex; align-items: center; gap: 16px; width: fit-content"
          >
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
          </div>
        </div>
      </div>
    </div>
  </sn-screen>
  {#if path[0] === "about"}
    <sn-screen title="About" backbuttonhidden>
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content; padding: 16px"
      >
        <p testid="settings.about.version">Version 1.0 (1)</p>
        <button testid="settings.about.close" onclick={() => (path = [])}>
          Close
        </button>
      </div>
    </sn-screen>
  {/if}
</sn-stack>

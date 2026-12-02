<script lang="ts">
  type Saved = {
    name: string;
    notifications: boolean;
    digest: boolean;
    theme: string;
    size: number;
  };

  const key = "settings";
  const themes = ["System", "Light", "Dark"];
  const saved = localStorage.getItem(key);
  const settings: Saved = $state(
    saved == null
      ? {
          name: "Sam Rivera",
          notifications: true,
          digest: false,
          theme: "System",
          size: 3,
        }
      : (JSON.parse(saved) as Saved),
  );

  let isSignedIn = $state(true);
  let isConfirming = $state(false);
  let path: Array<string | number> = $state([]);

  $effect(() => {
    localStorage.setItem(key, JSON.stringify(settings));
  });
</script>

<sn-stack bind:path>
  <sn-screen title="Settings">
    <form>
      <sn-section header="Account">
        <p testid="settings.account.state">
          {isSignedIn ? "Signed in" : "Signed out"}
        </p>
        <button testid="settings.signout" onclick={() => (isConfirming = true)}>
          Sign out
        </button>
        {#if isConfirming}
          <button
            testid="settings.signout.confirm"
            role="destructive"
            onclick={() => {
              isSignedIn = false;
              isConfirming = false;
            }}
          >
            Confirm sign out
          </button>
          <button
            testid="settings.signout.cancel"
            onclick={() => (isConfirming = false)}
          >
            Cancel
          </button>
        {/if}
        <button testid="settings.about" onclick={() => (path = ["about"])}>
          About
        </button>
      </sn-section>
      <sn-section header="Profile">
        <input
          testid="settings.name"
          autocomplete="name"
          autocorrect="off"
          placeholder="Name"
          bind:value={settings.name}
        />
      </sn-section>
      <sn-section header="Notifications">
        <label>
          Notifications
          <input
            type="checkbox"
            switch
            testid="settings.notifications"
            bind:checked={settings.notifications}
          />
        </label>
        <label>
          Weekly digest
          <input
            type="checkbox"
            switch
            testid="settings.digest"
            bind:checked={settings.digest}
          />
        </label>
      </sn-section>
      <sn-section header="Appearance">
        <hstack spacing={8}>
          {#each themes as theme (theme)}
            <button
              testid="settings.theme.{theme.toLowerCase()}"
              a11ytraits={theme === settings.theme ? "selected" : []}
              variant={theme === settings.theme ? "prominent" : "bordered"}
              onclick={() => (settings.theme = theme)}
            >
              {theme}
            </button>
          {/each}
        </hstack>
        <hstack>
          <p>Theme</p>
          <spacer />
          <p testid="settings.theme.value">{settings.theme}</p>
        </hstack>
        <hstack spacing={12}>
          <p>Text size</p>
          <spacer />
          <button
            testid="settings.textsize.decrement"
            variant="bordered"
            onclick={() => (settings.size = Math.max(1, settings.size - 1))}
          >
            −
          </button>
          <p testid="settings.textsize.value">{settings.size}</p>
          <button
            testid="settings.textsize.increment"
            variant="bordered"
            onclick={() => (settings.size = Math.min(5, settings.size + 1))}
          >
            +
          </button>
        </hstack>
      </sn-section>
    </form>
  </sn-screen>
  {#if path[0] === "about"}
    <sn-screen title="About" backbuttonhidden>
      <vstack spacing={8} padding>
        <p testid="settings.about.version">Version 1.0 (1)</p>
        <button testid="settings.about.close" onclick={() => (path = [])}>
          Close
        </button>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>

<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "Settings";

  let name = $state("");
  let saved = $state("");
</script>

<sn-list>
  <sn-section header="Profile" footer="Your name appears on messages you send.">
    <textfield
      testid="name"
      placeholder="Name"
      bind:value={name}
      onsubmit={() => (saved = name)}
    ></textfield>
  </sn-section>
</sn-list>
<p testid="echo">Hello, {name}</p>
<p testid="saved">Saved: {saved}</p>

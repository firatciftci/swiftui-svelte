<script lang="ts">
  let name = $state("");
  let notifications = $state(true);
</script>

<formview>
  <sn-section header="Profile">
    <textfield
      placeholder="Name"
      value={name}
      oninput={(value) => (name = value)}
    />
  </sn-section>
  <sn-section header="Preferences" footer="You can change this later.">
    <toggle checked={notifications} onchange={(next) => (notifications = next)}>
      Notifications
    </toggle>
  </sn-section>
</formview>

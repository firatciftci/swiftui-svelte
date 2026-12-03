<vstack padding background="secondarySystemBackground" radius={12}>
  <p>Touch and hold for a preview</p>
  <contextmenu>
    <button>
      <sn-label title="Open" icon="sf:arrow.up.forward.app" />
    </button>
    <preview>
      <vstack spacing={8} padding={24} width={260}>
        <sn-icon name="sf:photo" font="largeTitle" color="accent" />
        <p font="headline">Beach.jpg</p>
      </vstack>
    </preview>
  </contextmenu>
</vstack>

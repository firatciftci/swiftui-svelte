<script lang="ts">
  let bounces = $state(0);
  let shakes = $state(0);
</script>

<vstack testid="sequence-demos" spacing={32} padding>
  <button
    testid="bounce-button"
    variant="prominent"
    onclick={() => bounces++}
    phases={{
      steps: [
        {},
        { scale: 1.4, animation: { type: "easeOut", duration: 400 } },
        { scale: 1, animation: { type: "bouncy", duration: 500 } },
      ],
      trigger: bounces,
    }}>Bounce</button
  >
  <vstack spacing={12}>
    <p
      testid="shake-label"
      keyframes={{
        x: [
          { value: -40, duration: 150, curve: "linear" },
          { value: 40, duration: 300, curve: "linear" },
          { value: -20, duration: 200, curve: "linear" },
          { value: 0, duration: 150 },
        ],
        trigger: shakes,
      }}
    >
      Shaken {shakes} times
    </p>
    <button testid="shake-button" variant="bordered" onclick={() => shakes++}
      >Shake</button
    >
  </vstack>
  <hstack spacing={8}>
    <sn-icon
      name="sf:heart.fill"
      color="pink"
      font="title"
      label="Heart"
      phases={[
        { opacity: 0.3, scale: 0.9 },
        { opacity: 1, scale: 1.1, animation: { duration: 700 } },
      ]}
    />
    <p color="secondary">Pulses on its own</p>
  </hstack>
</vstack>

<script lang="ts">
  let bounces = $state(0);
  let shakes = $state(0);
</script>

<div class="flex flex-col items-center gap-8 w-fit p-4" testid="sequence-demos">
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
  <div class="flex flex-col items-center gap-3 w-fit">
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
  </div>
  <div class="flex items-center gap-2 w-fit">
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
  </div>
</div>

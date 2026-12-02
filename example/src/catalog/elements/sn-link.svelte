<script lang="ts">
  let taps = $state(0);
</script>

<sn-link value="detail" onclick={() => (taps += 1)}>
  <p>Push a value onto the stack's path</p>
</sn-link>
<p>Taps: {taps}</p>

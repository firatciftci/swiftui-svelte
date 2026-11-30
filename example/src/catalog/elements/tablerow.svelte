<script lang="ts">
  let picked = $state<Array<string | number>>([]);
</script>

<tableview multiple bind:selection={picked}>
  <tablecolumn title="Task" />
  <tablecolumn title="Owner" />
  {#each [["Draft the brief", "Ada"], ["Review the budget", "Grace"], ["Book the venue", "Alan"]] as [task, owner] (task)}
    <tablerow tag={task}>
      <labelview title={task} symbol="checklist"></labelview>
      <txt color="secondary">{owner}</txt>
    </tablerow>
  {/each}
</tableview>

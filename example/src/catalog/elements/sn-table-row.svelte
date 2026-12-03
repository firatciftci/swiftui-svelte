<script lang="ts">
  let picked = $state<Array<string | number>>([]);
</script>

<sn-table multiple bind:selection={picked}>
  <sn-table-column title="Task" />
  <sn-table-column title="Owner" />
  {#each [["Draft the brief", "Ada"], ["Review the budget", "Grace"], ["Book the venue", "Alan"]] as [task, owner] (task)}
    <sn-table-row tag={task}>
      <sn-label title={task} symbol="checklist"></sn-label>
      <txt color="secondary">{owner}</txt>
    </sn-table-row>
  {/each}
</sn-table>

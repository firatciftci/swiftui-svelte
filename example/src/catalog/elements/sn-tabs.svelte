<script lang="ts">
  const pages = ["Welcome", "Sync", "Done"];
  let page = $state<string | number>("Welcome");
</script>

<sn-tabs
  variant="page"
  indexdisplay="visible"
  selection={page}
  onselectionchange={(value) => (page = value)}
  background="indigo"
>
  {#each pages as title (title)}
    <sn-tab {title} value={title}>
      <txt font="largeTitle" weight="bold" color="white">{title}</txt>
    </sn-tab>
  {/each}
</sn-tabs>

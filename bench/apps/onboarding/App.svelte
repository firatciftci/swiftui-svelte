<script lang="ts">
  const key = "onboarding.complete";
  const titles = [
    "Track your week",
    "Share with your team",
    "Ready when you are",
  ];

  let isComplete = $state(localStorage.getItem(key) === "true");
  let page = $state<string | number>(0);

  const index = $derived(Number(page));

  function finish(): void {
    localStorage.setItem(key, "true");
    isComplete = true;
  }

  function restart(): void {
    localStorage.removeItem(key);
    page = 0;
    isComplete = false;
  }
</script>

{#if isComplete}
  <vstack spacing={16} padding>
    <h1 testid="onboarding.home.title">Welcome home</h1>
    <button testid="onboarding.restart" onclick={restart}>
      Show the introduction again
    </button>
  </vstack>
{:else}
  <vstack spacing={16} padding>
    <sn-tabs
      variant="page"
      indexdisplay="hidden"
      testid="onboarding.pager"
      a11ychildren="contain"
      bind:selection={page}
    >
      {#each titles as title, i (title)}
        <sn-tab {title} value={i}>
          <h1 testid="onboarding.page.{i}.title">{title}</h1>
        </sn-tab>
      {/each}
    </sn-tabs>
    <p testid="onboarding.progress">{index + 1} of {titles.length}</p>
    <hstack spacing={16}>
      {#if index < titles.length - 1}
        <button testid="onboarding.skip" onclick={finish}>Skip</button>
        <button testid="onboarding.next" onclick={() => (page = index + 1)}>
          Next
        </button>
      {:else}
        <button testid="onboarding.start" onclick={finish}>Get started</button>
      {/if}
    </hstack>
  </vstack>
{/if}

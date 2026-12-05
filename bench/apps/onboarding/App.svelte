<script lang="ts">
  const pages = [
    {
      title: "Track your week",
      body: "See everything you planned in one place.",
    },
    {
      title: "Share with your team",
      body: "Send a plan to a teammate with one tap.",
    },
    { title: "Ready when you are", body: "Start with a clean week." },
  ];

  let isComplete = $state(localStorage.getItem("onboarding") === "complete");
  let page = $state(0);

  function complete(): void {
    localStorage.setItem("onboarding", "complete");
    isComplete = true;
  }

  function restart(): void {
    localStorage.removeItem("onboarding");
    page = 0;
    isComplete = false;
  }
</script>

<sn-stack>
  <sn-screen title={isComplete ? "Home" : "Welcome"}>
    {#if isComplete}
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 12px; width: fit-content; padding: 16px"
      >
        <h1 testid="onboarding.home.title">Welcome home</h1>
        <button testid="onboarding.restart" onclick={restart}>
          Show the intro again
        </button>
      </div>
    {:else}
      <div
        style="display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; height: 100%; padding: 16px"
      >
        <sn-tabs
          style="flex: 1 1 0%; align-self: stretch"
          testid="onboarding.pager"
          variant="page"
          indexdisplay="hidden"
          selection={page}
          onselectionchange={({ detail }) => (page = Number(detail))}
        >
          {#each pages as item, index (item.title)}
            <sn-tab title={item.title} value={index}>
              <div
                style="display: flex; flex-direction: column; align-items: center; gap: 8px; width: fit-content; padding: 16px"
              >
                <h1 testid="onboarding.page.{index}.title">{item.title}</h1>
                <p>{item.body}</p>
              </div>
            </sn-tab>
          {/each}
        </sn-tabs>
        <p testid="onboarding.progress">{page + 1} of {pages.length}</p>
        <div
          style="display: flex; align-items: center; gap: 12px; width: fit-content"
        >
          {#if page < pages.length - 1}
            <button testid="onboarding.skip" onclick={complete}>Skip</button>
            <button
              testid="onboarding.next"
              variant="prominent"
              onclick={() => (page += 1)}
            >
              Next
            </button>
          {:else}
            <button
              testid="onboarding.start"
              variant="prominent"
              onclick={complete}
            >
              Get started
            </button>
          {/if}
        </div>
      </div>
    {/if}
  </sn-screen>
</sn-stack>

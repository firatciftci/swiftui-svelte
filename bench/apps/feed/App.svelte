<script lang="ts">
  const authors = [
    "Ada Okafor",
    "Ben Lindqvist",
    "Chen Wei",
    "Dana Reyes",
    "Eli Haddad",
    "Fatima Noor",
    "Gus Brandt",
    "Hana Sato",
  ];
  const bodies = [
    "Morning walk along the river.",
    "Finally finished the reading list.",
    "Trying a new soup recipe tonight.",
    "The garden is starting to bloom.",
    "Long train ride, short stories.",
  ];

  const posts = $state(
    Array.from({ length: 40 }, (_, index) => ({
      index,
      author: authors[index % authors.length] ?? "",
      body: bodies[index % bodies.length] ?? "",
      likes: (index * 7) % 23,
      isLiked: false,
    })),
  );

  let shown = $state(20);
  let path: Array<string | number> = $state([]);

  const open = $derived(path.length > 0 ? posts[Number(path[0])] : undefined);

  function toggle(post: (typeof posts)[number]): void {
    post.likes += post.isLiked ? -1 : 1;
    post.isLiked = !post.isLiked;
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Feed">
    <div style="overflow-y: auto">
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 16px; width: fit-content; padding: 16px"
      >
        {#each posts.slice(0, shown) as post (post.index)}
          <div
            style="display: flex; flex-direction: column; align-items: flex-start; gap: 6px; width: fit-content"
          >
            <strong testid="feed.post.{post.index}.author">{post.author}</strong
            >
            <p testid="feed.post.{post.index}.body">{post.body}</p>
            <div
              style="display: flex; align-items: center; gap: 12px; width: fit-content"
            >
              <p testid="feed.post.{post.index}.likes">{post.likes}</p>
              <button
                testid="feed.post.{post.index}.like"
                aria-pressed={post.isLiked}
                onclick={() => toggle(post)}
              >
                Like
              </button>
              <button
                testid="feed.post.{post.index}.open"
                onclick={() => (path = [post.index])}
              >
                Open
              </button>
            </div>
          </div>
        {/each}
        {#if shown < posts.length}
          <button testid="feed.more" onclick={() => (shown = posts.length)}>
            Load more
          </button>
        {/if}
      </div>
    </div>
  </sn-screen>
  {#if open != null}
    <sn-screen title="Post">
      <div
        style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; width: fit-content; padding: 16px"
      >
        <strong testid="feed.detail.author">{open.author}</strong>
        <p testid="feed.detail.body">{open.body}</p>
        <p testid="feed.detail.likes">{open.likes}</p>
        <button testid="feed.detail.close" onclick={() => (path = [])}>
          Close
        </button>
      </div>
    </sn-screen>
  {/if}
</sn-stack>

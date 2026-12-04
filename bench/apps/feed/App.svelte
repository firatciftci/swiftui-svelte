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
      <vstack alignment="leading" spacing={16} padding>
        {#each posts.slice(0, shown) as post (post.index)}
          <vstack alignment="leading" spacing={6}>
            <strong testid="feed.post.{post.index}.author">{post.author}</strong
            >
            <p testid="feed.post.{post.index}.body">{post.body}</p>
            <hstack spacing={12}>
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
            </hstack>
          </vstack>
        {/each}
        {#if shown < posts.length}
          <button testid="feed.more" onclick={() => (shown = posts.length)}>
            Load more
          </button>
        {/if}
      </vstack>
    </div>
  </sn-screen>
  {#if open != null}
    <sn-screen title="Post">
      <vstack alignment="leading" spacing={8} padding>
        <strong testid="feed.detail.author">{open.author}</strong>
        <p testid="feed.detail.body">{open.body}</p>
        <p testid="feed.detail.likes">{open.likes}</p>
        <button testid="feed.detail.close" onclick={() => (path = [])}>
          Close
        </button>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>

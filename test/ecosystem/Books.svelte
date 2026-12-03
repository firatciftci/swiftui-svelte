<script lang="ts">
  import { Client, fetchExchange } from "@urql/core";
  import { gql, queryStore } from "@urql/svelte";

  const { url }: { url: string } = $props();

  // svelte-ignore state_referenced_locally
  const books = queryStore<{ books: Array<{ title: string }> }>({
    client: new Client({ url, exchanges: [fetchExchange] }),
    query: gql`
      {
        books {
          title
        }
      }
    `,
  });
</script>

{#if $books.error != null}
  <p testid="error">{$books.error.message}</p>
{:else if $books.data != null}
  <sn-list testid="books">
    {#each $books.data.books as book (book.title)}
      <p>{book.title}</p>
    {/each}
  </sn-list>
{:else}
  <p>Loading</p>
{/if}

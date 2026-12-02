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
  <txt testid="error">{$books.error.message}</txt>
{:else if $books.data != null}
  <sn-list testid="books">
    {#each $books.data.books as book (book.title)}
      <txt>{book.title}</txt>
    {/each}
  </sn-list>
{:else}
  <txt>Loading</txt>
{/if}

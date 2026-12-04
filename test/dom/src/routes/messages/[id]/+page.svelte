<script lang="ts">
  import { untrack } from "svelte";
  import type { PageProps } from "@sveltenative/core/kit";
  import { useScreen } from "@sveltenative/core/kit";
  import type { Message } from "../../../messages.ts";

  const { data }: PageProps<{ id: string }, { message: Message }> = $props();
  const screen = useScreen();
  screen.title = untrack(() => data.message.subject);
</script>

<sn-toolbar placement="trailing">
  <button testid="reply">Reply</button>
</sn-toolbar>
<p testid="from">{data.message.from}</p>
<p id="body">{data.message.body}</p>
<a href="#body">Jump to Body</a>
<a href="/messages/{data.message.id}/thread">Show Thread</a>

<script lang="ts">
  import { untrack } from "svelte";
  import { useScreen } from "@sveltenative/swiftui/kit";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
  const screen = useScreen();
  screen.title = untrack(() => data.message.subject);
</script>

<sn-list>
  <sn-section header="From">
    <span testid="sender">{data.message.from}</span>
  </sn-section>
  <sn-section header="Message">
    <p>{data.message.body}</p>
    <a href="/messages/{data.message.id}/thread">Show Thread</a>
  </sn-section>
</sn-list>

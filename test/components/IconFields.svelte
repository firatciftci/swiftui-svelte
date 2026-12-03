<script lang="ts">
  import { iconFields } from "./state.svelte.ts";
</script>

<sn-tab title="Inbox" icon="material-symbols:inbox"></sn-tab>
<option icon="sf:bell">Chime</option>
<sn-search tokens={iconFields.tokens}></sn-search>

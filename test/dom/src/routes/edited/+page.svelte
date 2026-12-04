<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Edited";
</script>

<sn-toolbar>
  <sn-edit-button testid="edit" />
</sn-toolbar>
<sn-list testid="edited" editing={true} ondelete={() => {}}>
  <p>Draft</p>
</sn-list>

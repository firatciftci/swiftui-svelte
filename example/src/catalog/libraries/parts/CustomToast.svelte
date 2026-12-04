<script lang="ts">
  const { title, closeToast }: { title: string; closeToast: () => void } =
    $props();
</script>

<hstack
  spacing={12}
  padding={{ horizontal: 16, vertical: 12 }}
  radius={20}
  ios:glass-effect={{ tint: "purple" }}
  background="regularMaterial"
>
  <sn-icon name="sf:sparkles" font="title3" color="purple"></sn-icon>
  <p font="headline">{title}</p>
  <div class="flex-1"></div>
  <button variant="plain" onclick={closeToast}>
    <sn-icon name="sf:xmark" font="footnote" weight="semibold"></sn-icon>
  </button>
</hstack>

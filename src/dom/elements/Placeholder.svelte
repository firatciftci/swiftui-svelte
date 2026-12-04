<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";

  const { name, children }: { name: string; children?: Snippet } = $props();

  const unlink: Attachment<HTMLAnchorElement> = (element) => {
    const host = element.parentElement?.closest(
      'a[href], button, [role="button"], [role="link"], [aria-hidden="true"]',
    );
    if (host != null) element.removeAttribute("href");
  };
</script>

{#if import.meta.env.DEV}
  <a
    class="sn-placeholder"
    href="https://github.com/sveltenative/sveltenative/blob/main/documentation/docs/20-web/10-web-differences.md#elements-without-a-web-version"
    target="_blank"
    rel="noreferrer"
    data-sn-placeholder={name}
    {@attach unlink}
  >
    <code>&lt;{name}&gt;</code> has no web version
  </a>
{/if}
{@render children?.()}

<style>
  .sn-placeholder {
    display: block;
    padding: 0.5rem 0.75rem;
    border: 1px dashed var(--sn-separator);
    border-radius: var(--sn-radius);
    color: var(--sn-secondary-label);
    font-size: 0.8125rem;
    text-decoration: none;
    overflow-wrap: anywhere;
  }
</style>

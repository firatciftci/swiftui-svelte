<script lang="ts">
  import { log } from "./lifecycle.ts";
</script>

<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="page"
  {@attach (page) => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          log.push(`${entry.isIntersecting} ${entry.intersectionRatio}`);
      },
      { threshold: [0, 0.5], rootMargin: "10px 5%" },
    );
    observer.observe(page);
    return () => observer.disconnect();
  }}
></div>

<script lang="ts">
  import { log } from "./lifecycle.ts";
</script>

<vstack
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
></vstack>

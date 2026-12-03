<script lang="ts">
  let rating = $state(3);
  let last = $state("none");
</script>

<hstack
  testid="rating"
  a11ychildren="combine"
  aria-label="Rating"
  aria-valuetext="{rating} stars"
  aria-description="Swipe up or down to change the rating"
  role="slider"
  aria-valuenow={rating}
  a11yactions={["Reset", "Maximum"]}
  ona11yaction={({ detail: name }) => {
    last = name;
    rating = name === "Reset" ? 0 : 5;
  }}
  onkeydown={(event) =>
    (rating += { ArrowUp: 1, ArrowDown: -1 }[event.key] ?? 0)}
>
  <sn-icon name="sf:star.fill" />
  <p>{rating}</p>
</hstack>
<p testid="title" role="heading" aria-level={1}>Ratings</p>
<p testid="decoration" aria-hidden="true">★★★</p>
<p testid="last">{last}</p>

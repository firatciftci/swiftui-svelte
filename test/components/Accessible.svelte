<script lang="ts">
  let rating = $state(3);
  let last = $state("none");
</script>

<div
  class="flex items-center gap-2 w-fit"
  testid="rating"
  aria-label="Rating"
  ios:input-labels={["Rating", "Stars"]}
  aria-valuetext="{rating} stars"
  aria-description="Swipe up or down to change the rating"
  role="slider"
  aria-valuenow={rating}
  onkeydown={(event) =>
    (rating += { ArrowUp: 1, ArrowDown: -1 }[event.key] ?? 0)}
>
  <sn-icon name="sf:star.fill" />
  <p>{rating}</p>
  <sn-actions>
    <button
      testid="reset"
      onclick={() => {
        last = "Reset";
        rating = 0;
      }}>Reset</button
    >
    <button
      onclick={() => {
        last = "Maximum";
        rating = 5;
      }}>Maximum</button
    >
  </sn-actions>
</div>
<p testid="title" role="heading" aria-level={1}>Ratings</p>
<p testid="decoration" aria-hidden="true">★★★</p>
<p testid="last">{last}</p>

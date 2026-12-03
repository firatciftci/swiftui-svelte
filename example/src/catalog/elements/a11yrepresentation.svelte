<script lang="ts">
  let rating = $state(3);
</script>

<vstack spacing={12} padding>
  <hstack spacing={4}>
    {#each [1, 2, 3, 4, 5] as star (star)}
      <button onclick={() => (rating = star)}>
        <sn-icon
          name={star <= rating ? "sf:star.fill" : "sf:star"}
          label="Star {star}"
          color="orange"
          font="title2"
        ></sn-icon>
      </button>
    {/each}
    <a11yrepresentation>
      <input
        type="range"
        aria-label="Rating"
        value={rating}
        min={0}
        max={5}
        step={1}
        oninput={(event) => (rating = event.currentTarget.valueAsNumber)}
      />
    </a11yrepresentation>
  </hstack>
  <p testid="rating-value">{rating} of 5 stars</p>
</vstack>

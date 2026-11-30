<script lang="ts">
  let rating = $state(3);
</script>

<vstack spacing={12} padding>
  <hstack spacing={4}>
    {#each [1, 2, 3, 4, 5] as star (star)}
      <btn onclick={() => (rating = star)}>
        <sfsymbol
          name={star <= rating ? "star.fill" : "star"}
          label="Star {star}"
          color="orange"
          font="title2"
        ></sfsymbol>
      </btn>
    {/each}
    <a11yrepresentation>
      <slider
        a11ylabel="Rating"
        value={rating}
        min={0}
        max={5}
        step={1}
        oninput={(value) => (rating = value)}
      ></slider>
    </a11yrepresentation>
  </hstack>
  <txt testid="rating-value">{rating} of 5 stars</txt>
</vstack>

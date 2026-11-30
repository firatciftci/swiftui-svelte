<tableview>
  <tablecolumn title="City" width={{ min: 120, ideal: 200 }} />
  <tablecolumn title="Country" />
  <tablecolumn title="Population" width={110} />
  {#each [["Tokyo", "Japan", "37.1M"], ["Delhi", "India", "33.8M"], ["Shanghai", "China", "29.9M"]] as [city, country, population] (city)}
    <tablerow>
      <txt>{city}</txt>
      <txt color="secondary">{country}</txt>
      <txt monospaceddigit>{population}</txt>
    </tablerow>
  {/each}
</tableview>

<sn-table>
  <sn-table-column title="City" width={{ min: 120, ideal: 200 }} />
  <sn-table-column title="Country" />
  <sn-table-column title="Population" width={110} />
  {#each [["Tokyo", "Japan", "37.1M"], ["Delhi", "India", "33.8M"], ["Shanghai", "China", "29.9M"]] as [city, country, population] (city)}
    <sn-table-row>
      <txt>{city}</txt>
      <txt color="secondary">{country}</txt>
      <txt monospaceddigit>{population}</txt>
    </sn-table-row>
  {/each}
</sn-table>

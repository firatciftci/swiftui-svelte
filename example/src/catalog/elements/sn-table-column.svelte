<sn-table>
  <sn-table-column title="City" width={{ min: 120, ideal: 200 }} />
  <sn-table-column title="Country" />
  <sn-table-column title="Population" width={110} />
  {#each [["Tokyo", "Japan", "37.1M"], ["Delhi", "India", "33.8M"], ["Shanghai", "China", "29.9M"]] as [city, country, population] (city)}
    <sn-table-row>
      <p>{city}</p>
      <p color="secondary">{country}</p>
      <p monospaceddigit>{population}</p>
    </sn-table-row>
  {/each}
</sn-table>

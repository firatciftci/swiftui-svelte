<div class="flex items-center gap-6 w-fit mx-auto p-4">
  <meter
    testid="battery-meter"
    value={0.7}
    variant="circularCapacity"
    current="70%"
  >
    <p>Battery</p>
  </meter>
  <meter
    value={21}
    min={0}
    max={40}
    variant="circular"
    current="21°"
    minlabel="0"
    maxlabel="40"
  >
    <p>Temperature</p>
  </meter>
  <meter value={0.4} variant="linearCapacity" width={120}>
    <p>Storage</p>
  </meter>
</div>

<script lang="ts">
  import { theme } from "../../theme.ts";
</script>

<div
  class="flex flex-col items-center w-fit gap-3 rounded-xl corner-squircle bg-neutral-100 p-4 dark:bg-neutral-900"
>
  <p class="text-neutral-800 dark:text-neutral-50">Native variants</p>
  <p
    class="ios:text-blue-600 android:text-green-600 web:text-red-700 dark:web:text-red-400"
  >
    Blue on iOS, green on Android
  </p>
  <p
    class="contrast-more:font-bold portrait:text-neutral-700 landscape:text-neutral-600 dark:portrait:text-neutral-300 dark:landscape:text-neutral-400"
  >
    Bold with Increase Contrast
  </p>
  <p class="label-color">Label color from platformColor</p>
  <div class="flex items-center w-fit gap-2">
    <button
      class="cursor-pointer rounded-full bg-brand-500 p-2 text-white elevation-md ripple-brand-500"
      onclick={() => {}}
    >
      <sn-icon name="sf:star.fill" size={16} label="favorite" />
    </button>
    <p color="light-dark({theme.colorBrand700}, {theme.colorBrand500})">
      Brand color from the theme
    </p>
  </div>
  <div class="flex flex-col items-center gap-0.5 w-fit hairline rounded-lg p-3">
    <p class="text-sm text-neutral-600 dark:text-neutral-300">
      Hairline border
    </p>
  </div>
</div>

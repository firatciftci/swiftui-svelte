<hstack class="items-center gap-2">
  <button
    class="cursor-pointer p-2 text-neutral-800 opacity-80 transition-opacity hover:opacity-100 active:opacity-100 dark:text-neutral-50"
    onclick={() => {}}
  >
    <sn-icon
      name="sf:plus.diamond"
      size={20}
      weight="semibold"
      label="Suggest a word"
    />
  </button>
  <button
    class="cursor-pointer p-2 text-neutral-800 opacity-80 transition-opacity hover:opacity-100 active:opacity-100 dark:text-neutral-50"
    onclick={() => {}}
  >
    <sn-icon
      name="sf:envelope"
      size={20}
      weight="semibold"
      label="Contact us"
    />
  </button>
</hstack>
<div
  testid="tailwind-text"
  class="@container mt-2 flex flex-col gap-2 rounded-lg border-t border-neutral-300 pt-2 dark:border-neutral-700"
>
  <p boxsizing="border-box" width={160} border={{ width: 2, color: "orange" }}>
    Sized with its border inside
  </p>
  <p
    margin={{ horizontal: "auto" }}
    balanced
    class="text-sm text-neutral-600 dark:text-neutral-300"
  >
    Centered with margin, and balanced across its lines
  </p>
  <p class="self-end text-sm text-neutral-600 dark:text-neutral-300">
    Aligned to the end of the stack
  </p>
  <p class="text-sm text-neutral-600 dark:text-neutral-300">
    Borders take space, like padding
  </p>
</div>
<hstack testid="tailwind-filters" class="mt-2 items-start gap-3">
  <vstack class="items-center gap-1">
    <vstack
      class="h-12 w-12 rounded-lg bg-red-500"
      testid="original-tile"
      aria-label="Red tile"
    />
    <p class="text-xs">Original</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack
      class="h-12 w-12 rounded-lg bg-red-500 grayscale"
      testid="grayscale-tile"
      aria-label="Red tile in grayscale"
    />
    <p class="text-xs">grayscale</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 saturate-50" />
    <p class="text-xs">saturate-50</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 hue-rotate-90" />
    <p class="text-xs">hue-rotate-90</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 invert" />
    <p class="text-xs">invert</p>
  </vstack>
</hstack>
<div class="relative mt-2">
  <hstack class="gap-4">
    <circleshape fill="orange" width={64} height={64} />
    <circleshape fill="teal" width={64} height={64} />
    <circleshape fill="purple" width={64} height={64} />
  </hstack>
  <p
    class="absolute inset-x-0 top-4 mx-auto w-fit rounded-xl bg-white/30 px-4 py-2 backdrop-blur-md"
    testid="frosted-glass"
  >
    Frosted with backdrop-blur-md
  </p>
</div>
<p
  testid="uppercase-caption"
  class="mt-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase"
>
  Uppercase with Tailwind
</p>

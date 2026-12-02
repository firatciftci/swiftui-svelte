<hstack class="items-center gap-2">
  <button
    class="cursor-pointer p-2 text-neutral-800 opacity-80 transition-opacity hover:opacity-100 active:opacity-100 dark:text-neutral-50"
    onclick={() => {}}
  >
    <sn-icon
      name="sf:plus.diamond"
      size={20}
      weight="semibold"
      label="yeni sözcük öner"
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
      label="iletişime geç"
    />
  </button>
</hstack>
<vstack
  class="mt-2 gap-2 rounded-lg border-t border-neutral-300 pt-2 dark:border-neutral-700"
  css
  direction="vertical"
  container=""
>
  <txt
    boxsizing="border-box"
    width={160}
    border={{ width: 2, color: "orange" }}
  >
    Sized with its border inside
  </txt>
  <txt
    margin={{ horizontal: "auto" }}
    balanced
    class="text-sm text-neutral-600 dark:text-neutral-300"
  >
    Centered with margin, and balanced across its lines
  </txt>
  <txt selfalign="end" class="text-sm text-neutral-600 dark:text-neutral-300">
    Aligned to the end of the stack
  </txt>
  <txt class="text-sm text-neutral-600 dark:text-neutral-300">
    Borders take space, like padding
  </txt>
</vstack>
<hstack class="mt-2 items-start gap-3">
  <vstack class="items-center gap-1">
    <vstack
      class="h-12 w-12 rounded-lg bg-red-500"
      testid="original-tile"
      a11ylabel="Red tile"
    />
    <txt class="text-xs">Original</txt>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack
      class="h-12 w-12 rounded-lg bg-red-500 grayscale"
      testid="grayscale-tile"
      a11ylabel="Red tile in grayscale"
    />
    <txt class="text-xs">grayscale</txt>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 saturate-50" />
    <txt class="text-xs">saturate-50</txt>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 hue-rotate-90" />
    <txt class="text-xs">hue-rotate-90</txt>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 invert" />
    <txt class="text-xs">invert</txt>
  </vstack>
</hstack>
<zstack class="mt-2">
  <hstack class="gap-4">
    <circleshape fill="orange" width={64} height={64} />
    <circleshape fill="teal" width={64} height={64} />
    <circleshape fill="purple" width={64} height={64} />
  </hstack>
  <txt
    class="rounded-xl bg-white/30 px-4 py-2 backdrop-blur-md"
    testid="frosted-glass">Frosted with backdrop-blur-md</txt
  >
</zstack>
<txt class="mt-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase"
  >Uppercase with Tailwind</txt
>

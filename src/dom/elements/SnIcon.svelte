<script lang="ts">
  import type { Snippet } from "svelte";
  import iconOf from "virtual:sveltenative/dom-icons";
  import type { NativeElements } from "../../elements.ts";
  import type { Matrix } from "../../icons/types.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { dev } from "../kit-environment.ts";
  import modifiers from "../modifiers.ts";

  const {
    name,
    web,
    label,
    strokewidth,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-icon"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const requested = $derived(web ?? name);
  const icon = $derived.by(() => {
    if (requested == null) return undefined;
    const found = iconOf(requested);
    if (found == null && dev)
      console.error(
        `sn-icon: "${requested}" isn't in the icon table. Add it to \`icons.include\` in svelteNativeWeb() when it's computed at run time.`,
      );
    return found;
  });
  const lineWidth = $derived(modifiers.strokeWidth(strokewidth));

  function transformOf(matrix: Matrix): string | undefined {
    const [a, b, c, d, e, f] = matrix;
    const isIdentity =
      a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0;
    return isIdentity ? undefined : `matrix(${matrix.join(" ")})`;
  }
</script>

{#if icon != null}
  <svg
    {@attach bindThis(sn_this)}
    {...modifiers.forwarded(rest)}
    class={["sn-icon", className]}
    {style}
    {...modifiers.disabled(disabled)}
    viewBox={icon.viewBox.join(" ")}
    role={label == null ? undefined : "img"}
    aria-label={label}
    aria-hidden={label == null ? "true" : undefined}
    focusable="false"
    data-testid={testid}
  >
    {#each icon.shapes as shape, index (index)}
      <path
        d={shape.d}
        fill={modifiers.iconPaint(shape.fill)}
        fill-rule={shape.fillRule}
        stroke={modifiers.iconPaint(shape.stroke)}
        stroke-width={lineWidth ?? shape.strokeWidth}
        stroke-linecap={shape.lineCap}
        stroke-linejoin={shape.lineJoin}
        opacity={shape.opacity === 1 ? undefined : shape.opacity}
        transform={transformOf(shape.transform)}
      />
    {/each}
  </svg>
{:else}
  <span
    {@attach bindThis(sn_this)}
    {...modifiers.forwarded(rest)}
    class={["sn-icon", className]}
    {style}
    {...modifiers.disabled(disabled)}
    role={label == null ? undefined : "img"}
    aria-label={label}
    aria-hidden={label == null ? "true" : undefined}
    data-testid={testid}>{@render children?.()}</span
  >
{/if}

<style>
  .sn-icon {
    display: inline-block;
    inline-size: 1em;
    block-size: 1em;
    flex: none;
    vertical-align: -0.125em;
  }

  span.sn-icon:not(:empty) {
    display: inline-flex;
    inline-size: auto;
    block-size: auto;
  }
</style>

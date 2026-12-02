<script lang="ts">
  import type { NativeElements } from "../../elements.ts";

  let {
    value = $bindable(),
    placeholder,
    oninput,
    onsubmit,
    autocapitalize,
    autocorrect,
    disabled,
    testid,
    class: className,
    style,
  }: Extract<NativeElements["textfield"], { format?: undefined }> = $props();

  const capitalization = $derived(
    autocapitalize == null
      ? undefined
      : autocapitalize === "never"
        ? "none"
        : autocapitalize,
  );
</script>

<input
  class={["sn-textfield", className]}
  {style}
  type="text"
  value={value ?? ""}
  {placeholder}
  {disabled}
  aria-label={placeholder}
  data-testid={testid}
  autocapitalize={capitalization}
  autocorrect={autocorrect == null ? undefined : autocorrect ? "on" : "off"}
  oninput={(event) => {
    value = event.currentTarget.value;
    oninput?.(event.currentTarget.value);
  }}
  onkeydown={(event) => {
    if (event.key === "Enter" && !event.isComposing) onsubmit?.();
  }}
/>

<style>
  .sn-textfield {
    inline-size: 100%;
    min-inline-size: 0;
    box-sizing: border-box;
  }
</style>

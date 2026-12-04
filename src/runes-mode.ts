import type { CompileOptions } from "svelte/compiler";
import type { Plugin } from "vite";

type DynamicCompileOptions = (data: {
  filename: string;
  code: string;
  compileOptions: Partial<CompileOptions>;
}) =>
  | Promise<Partial<CompileOptions> | undefined>
  | Partial<CompileOptions>
  | undefined;

type SvelteOptions = {
  compilerOptions: CompileOptions;
  dynamicCompileOptions?: DynamicCompileOptions;
};

function isSvelteOptions(value: unknown): value is SvelteOptions {
  return (
    value != null &&
    typeof value === "object" &&
    "compilerOptions" in value &&
    value.compilerOptions != null &&
    typeof value.compilerOptions === "object"
  );
}

export function requireRunes(plugins: ReadonlyArray<Plugin>): void {
  for (const plugin of plugins) {
    if (plugin.name !== "vite-plugin-svelte:config") continue;
    const api: unknown = plugin.api;
    if (api == null || typeof api !== "object" || !("options" in api)) continue;
    const { options } = api;
    if (!isSvelteOptions(options)) continue;
    options.compilerOptions.runes = true;
    const dynamic = options.dynamicCompileOptions;
    if (dynamic == null) continue;
    options.dynamicCompileOptions = async (data) => ({
      ...(await dynamic(data)),
      runes: true,
    });
  }
}

import process from "node:process";
import { resolveConfig } from "vite";

type PluginApi = { sync: () => Array<string>; outFile: () => string };

function isPluginApi(api: unknown): api is PluginApi {
  return (
    typeof api === "object" &&
    api != null &&
    "sync" in api &&
    typeof api.sync === "function" &&
    "outFile" in api &&
    typeof api.outFile === "function"
  );
}

export async function pluginApi(
  root: string,
  command: string,
): Promise<PluginApi> {
  const config = await resolveConfig({ root, logLevel: "silent" }, "build");
  const plugin = config.plugins.find(({ name }) => name === "sveltenative");
  if (plugin == null || !isPluginApi(plugin.api)) {
    throw new Error(
      `sveltenative ${command}: the Vite config in ${root} doesn't use the svelteNative() plugin. Run ${command} from the folder with your vite.config.ts.`,
    );
  }
  return plugin.api;
}

export async function sync(root = process.cwd()): Promise<void> {
  const api = await pluginApi(root, "sync");
  for (const warning of api.sync()) console.warn(warning);
}

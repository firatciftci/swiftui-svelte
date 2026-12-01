import process from "node:process";
import { resolveConfig } from "vite";

type PluginApi = { sync: () => Array<string>; outFile: () => string };
type TailwindApi = { sync: () => Promise<void> };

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

function isTailwindApi(api: unknown): api is TailwindApi {
  return (
    typeof api === "object" &&
    api != null &&
    "sync" in api &&
    typeof api.sync === "function"
  );
}

async function pluginApis(
  root: string,
  command: string,
): Promise<{ native: PluginApi; tailwind?: TailwindApi }> {
  const config = await resolveConfig({ root, logLevel: "silent" }, "build");
  const plugin = config.plugins.find(({ name }) => name === "sveltenative");
  if (plugin == null || !isPluginApi(plugin.api)) {
    throw new Error(
      `sveltenative ${command}: the Vite config in ${root} doesn't use the svelteNative() plugin. Run ${command} from the folder with your vite.config.ts.`,
    );
  }
  const tailwind = config.plugins.find(
    ({ name }) => name === "sveltenative:tailwind",
  )?.api as unknown;
  return { native: plugin.api, ...(isTailwindApi(tailwind) && { tailwind }) };
}

export async function pluginApi(
  root: string,
  command: string,
): Promise<PluginApi> {
  const { native } = await pluginApis(root, command);
  return native;
}

export async function sync(root = process.cwd()): Promise<void> {
  const { native, tailwind } = await pluginApis(root, "sync");
  for (const warning of native.sync()) console.warn(warning);
  await tailwind?.sync();
}

import path from "node:path";

const host = path.join(import.meta.dirname, "../../example/ios/SvelteHost");

export const images = {
  catalogs: [path.join(host, "Assets.xcassets")],
  resources: [path.join(host, "Resources")],
};

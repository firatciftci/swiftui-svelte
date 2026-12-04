const folder = `${import.meta.dirname.replaceAll("\\", "/")}/web/`;
const names = new Set(["standard", "imagery", "hybrid"]);

function checked(style) {
  if (style == null) return;
  if (typeof style === "string" && style !== "") return style;
  if (typeof style === "object" && !Array.isArray(style)) {
    for (const [name, url] of Object.entries(style)) {
      if (url === "" || typeof url !== "string" || !names.has(name))
        throw new TypeError(
          `maps(): style.${name} isn't a style URL. Pass a URL for standard, imagery, or hybrid.`,
        );
    }
    return { ...style };
  }
  throw new TypeError(
    "maps(): style must be a style URL or an object of them.",
  );
}

export function maps({ style } = {}) {
  return [
    {
      name: "mapview",
      component: `${folder}MapView.svelte`,
      attributes: ["latitude", "longitude", "span", "mapstyle"],
      config: { style: checked(style) ?? null },
    },
    {
      name: "mapmarker",
      component: `${folder}MapMarker.svelte`,
      attributes: ["latitude", "longitude", "title", "symbol", "tint"],
      icons: ["symbol"],
    },
  ];
}

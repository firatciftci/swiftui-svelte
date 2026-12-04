const folder = `${import.meta.dirname.replaceAll("\\", "/")}/web/`;
const shared = ["x", "y", "series", "color", "opacity", "label"];
const marks = {
  barmark: [...shared, "stacking", "radius"],
  linemark: [...shared, "interpolation", "symbol", "linewidth"],
  pointmark: [...shared, "symbol", "size"],
  areamark: [...shared, "stacking", "interpolation"],
  rulemark: ["x", "y", "color", "opacity", "label", "linewidth"],
  sectormark: [
    "angle",
    "series",
    "color",
    "opacity",
    "label",
    "innerradius",
    "outerradius",
    "angularinset",
    "radius",
  ],
};

export const charts = [
  {
    name: "chart",
    component: `${folder}Chart.svelte`,
    attributes: [
      "legend",
      "xaxis",
      "yaxis",
      "xlabel",
      "ylabel",
      "xdomain",
      "ydomain",
      "colors",
      "xselection",
      "sectorselection",
      "onxselectionchange",
      "onsectorselectionchange",
    ],
  },
  ...Object.entries(marks).map(([name, attributes]) => ({
    name,
    component: `${folder}Mark.svelte`,
    attributes,
  })),
];

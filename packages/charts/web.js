const folder = `${import.meta.dirname.replaceAll("\\", "/")}/web/`;
const shared = ["x", "y", "series", "color", "opacity", "label"];
const marks = {
  bar: [...shared, "stacking", "radius"],
  line: [...shared, "interpolation", "symbol", "linewidth"],
  point: [...shared, "symbol", "size"],
  area: [...shared, "stacking", "interpolation"],
  rule: ["x", "y", "color", "opacity", "label", "linewidth"],
  sector: [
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
  ...Object.entries(marks).map(([mark, attributes]) => ({
    name: `${mark}mark`,
    component: `${folder}Mark.svelte`,
    attributes,
    props: { mark },
  })),
];

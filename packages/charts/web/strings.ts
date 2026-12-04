export const strings = {
  chart: "Chart",
  barChart: "Bar chart",
  lineChart: "Line chart",
  areaChart: "Area chart",
  scatterPlot: "Scatter plot",
  pieChart: "Pie chart",
  empty: "Chart with no data.",
  title: (title: string) => `${title}.`,
  seriesSummary: (count: number, names: string) =>
    count === 1 ? `1 series: ${names}.` : `${String(count)} series: ${names}.`,
  sectorSummary: (count: number, names: string) =>
    count === 1 ? `1 slice: ${names}.` : `${String(count)} slices: ${names}.`,
  axis: (axis: "x" | "y", label: string | null, range: string) => {
    const name = axis === "x" ? "X axis" : "Y axis";
    return label == null
      ? `${name}: ${range}.`
      : `${name}, ${label}: ${range}.`;
  },
  range: (from: string, to: string) =>
    from === to ? from : `${from} to ${to}`,
  series: "Series",
  value: "Value",
  share: "Share",
  label: "Label",
  x: "X",
  y: "Y",
};

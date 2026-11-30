import type { NativeElement, ShapeStyle } from "@sveltenative/swiftui/elements";

/** A value on a chart axis. A number goes on a numeric axis, a `Date` or an ISO 8601 date string such as `2026-03-01` on a date axis, and any other string is a category. Every mark in a chart needs the same kind of value on each axis. */
export type PlotValue = number | string | Date;

type Stacking = "standard" | "normalized" | "center" | "unstacked";

type Interpolation =
  | "linear"
  | "catmullRom"
  | "cardinal"
  | "monotone"
  | "stepStart"
  | "stepCenter"
  | "stepEnd";

type ChartSymbol =
  | "circle"
  | "square"
  | "triangle"
  | "diamond"
  | "pentagon"
  | "plus"
  | "cross"
  | "asterisk";

type MarkBase = {
  /** The mark's position along the x axis. */
  x: PlotValue;
  /** The mark's position along the y axis. */
  y: PlotValue;
  /** The series the mark belongs to. The marks of a series share a color and a legend entry, and the points of a line or area series connect. */
  series?: string;
  /** The mark's color, when it has no `series`. To color series, use `colors` on the `chart`. */
  color?: ShapeStyle;
  /** The mark's opacity, from 0 to 1. */
  opacity?: number;
  /** A caption drawn above the mark. */
  label?: string;
};

export type BarMarkAttributes = MarkBase & {
  /** How marks at the same position stack: `standard` (the default) piles them up, `normalized` scales each pile to fill the axis, `center` centers each pile on zero, and `unstacked` draws them over each other. */
  stacking?: Stacking;
  /** The corner radius of the bar, in points. */
  radius?: number;
};

export type LineMarkAttributes = MarkBase & {
  /** How the line connects its points: `linear` (the default), `catmullRom`, `cardinal`, or `monotone` for curves, or `stepStart`, `stepCenter`, or `stepEnd` for steps. */
  interpolation?: Interpolation;
  /** The shape drawn at each point: `circle`, `square`, `triangle`, `diamond`, `pentagon`, `plus`, `cross`, or `asterisk`. */
  symbol?: ChartSymbol;
  /** The width of the line, in points. */
  linewidth?: number;
};

export type PointMarkAttributes = MarkBase & {
  /** The shape drawn at each point: `circle`, `square`, `triangle`, `diamond`, `pentagon`, `plus`, `cross`, or `asterisk`. */
  symbol?: ChartSymbol;
  /** The width and height of the symbol, in points. */
  size?: number;
};

export type AreaMarkAttributes = MarkBase & {
  /** How marks at the same position stack: `standard` (the default) piles them up, `normalized` scales each pile to fill the axis, `center` centers each pile on zero, and `unstacked` draws them over each other. */
  stacking?: Stacking;
  /** How the line connects its points: `linear` (the default), `catmullRom`, `cardinal`, or `monotone` for curves, or `stepStart`, `stepCenter`, or `stepEnd` for steps. */
  interpolation?: Interpolation;
};

export type RuleMarkAttributes = {
  /** Where a vertical rule crosses the x axis. */
  x?: PlotValue;
  /** Where a horizontal rule crosses the y axis, such as a target or an average. */
  y?: PlotValue;
  /** The mark's color, when it has no `series`. To color series, use `colors` on the `chart`. */
  color?: ShapeStyle;
  /** The mark's opacity, from 0 to 1. */
  opacity?: number;
  /** A caption drawn above the mark. */
  label?: string;
  /** The width of the line, in points. */
  linewidth?: number;
};

export type SectorMarkAttributes = {
  /** The size of the sector. Each sector's share of the pie is its angle divided by the total of all the angles. */
  angle: number;
  /** The name of the sector. It gives the sector a color and a legend entry, and it's the value that `sectorselection` reports. */
  series?: string;
  /** The mark's color, when it has no `series`. To color series, use `colors` on the `chart`. */
  color?: ShapeStyle;
  /** The mark's opacity, from 0 to 1. */
  opacity?: number;
  /** A caption drawn on the sector. */
  label?: string;
  /** The radius of the hole in the middle, as a fraction of the pie's radius from 0 to 1. Set it to draw a donut. */
  innerradius?: number;
  /** The radius of the sector, as a fraction of the pie's radius from 0 to 1. Defaults to 1. */
  outerradius?: number;
  /** The gap between neighboring sectors, in points. */
  angularinset?: number;
  /** The corner radius of the sector, in points. */
  radius?: number;
};

export type ChartAttributes = {
  /** Where the legend of the series goes: `automatic` (the default), `visible`, `hidden`, or a position: `top`, `bottom`, `leading`, or `trailing`. */
  legend?:
    | "automatic"
    | "visible"
    | "hidden"
    | "top"
    | "bottom"
    | "leading"
    | "trailing";
  /** Whether the x axis shows. Defaults to `true`. */
  xaxis?: boolean;
  /** Whether the y axis shows. Defaults to `true`. */
  yaxis?: boolean;
  /** A title for the x axis. */
  xlabel?: string;
  /** A title for the y axis. */
  ylabel?: string;
  /** The range of a numeric x axis, as `[lowest, highest]`. Without it, the axis fits the data. */
  xdomain?: [number, number];
  /** The range of a numeric y axis, as `[lowest, highest]`. Without it, the axis fits the data. */
  ydomain?: [number, number];
  /** The color of each series, by name, such as `{ North: "blue", South: "orange" }`. A series that isn't listed gets a color from the default palette. */
  colors?: Record<string, ShapeStyle>;
  /** The x value under the person's finger while they touch and hold the chart, or `null` when they don't. Use `bind:xselection` to follow it. On a date axis it's an ISO 8601 string, and on a numeric axis it can be any number in range, not only the values of the marks. */
  xselection?: PlotValue | null;
  /** The `series` of the sector under the person's finger while they touch and hold a pie, or `null` when they don't. Use `bind:sectorselection` to follow it. */
  sectorselection?: string | null;
};

export type ChartEvents = {
  /** Fires as the x value under the person's finger changes, in the same form as `xselection`, and fires with `null` when they lift their finger. */
  xselectionchange: string | number | null;
  /** Fires with the `series` of the sector under the person's finger as it changes, and fires with `null` when they lift their finger. */
  sectorselectionchange: string | null;
};

declare module "@sveltenative/swiftui/elements" {
  interface NativeElements {
    /** A Swift Charts `Chart`: draws the marks inside it, such as `barmark` and `linemark`, with axes and a legend. */
    chart: NativeElement<ChartAttributes, ChartEvents>;
    /** A `BarMark`: a bar at `x` that reaches `y`, or a horizontal bar at `y` that reaches `x` when `x` is the number. */
    barmark: BarMarkAttributes;
    /** A `LineMark`: a point on the line through the marks of its series. */
    linemark: LineMarkAttributes;
    /** A `PointMark`: a symbol at `x` and `y`, as in a scatter plot. */
    pointmark: PointMarkAttributes;
    /** An `AreaMark`: fills the area between zero and the line through the marks of its series. */
    areamark: AreaMarkAttributes;
    /** A `RuleMark`: a vertical line at `x`, or a horizontal line at `y`. */
    rulemark: RuleMarkAttributes;
    /** A `SectorMark`: a slice of a pie, or of a donut with `innerradius`. A chart of sector marks has no axes, so it can't also hold marks with x and y. */
    sectormark: SectorMarkAttributes;
  }
}

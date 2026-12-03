import type { FullAutoFill, SvelteHTMLElements } from "svelte/elements";
import type { IconName } from "./icons/types.ts";
import type { HostEnvironment, ReservedRegion } from "./web/environment.ts";

export type { SvelteHTMLElements } from "svelte/elements";

/** An Apple text style, which scales with Dynamic Type. @platform ios */
type Font =
  | "largeTitle"
  | "title"
  | "title2"
  | "title3"
  | "headline"
  | "subheadline"
  | "body"
  | "callout"
  | "footnote"
  | "caption"
  | "caption2";
type Weight =
  | "ultraLight"
  | "thin"
  | "light"
  | "regular"
  | "medium"
  | "semibold"
  | "bold"
  | "heavy"
  | "black";
type NamedColor =
  | "primary"
  | "secondary"
  | "accent"
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "mint"
  | "teal"
  | "cyan"
  | "blue"
  | "indigo"
  | "purple"
  | "pink"
  | "brown"
  | "gray"
  | "white"
  | "black"
  | "clear"
  | "transparent";
/** A system color, named as in UIKit, that adapts to light and dark mode and to Increase Contrast. @platform ios */
type SystemColor =
  | "systemBackground"
  | "secondarySystemBackground"
  | "tertiarySystemBackground"
  | "systemGroupedBackground"
  | "secondarySystemGroupedBackground"
  | "tertiarySystemGroupedBackground"
  | "label"
  | "secondaryLabel"
  | "tertiaryLabel"
  | "quaternaryLabel"
  | "placeholderText"
  | "separator"
  | "opaqueSeparator"
  | "link"
  | "systemFill"
  | "secondarySystemFill"
  | "tertiarySystemFill"
  | "quaternarySystemFill"
  | "systemGray"
  | "systemGray2"
  | "systemGray3"
  | "systemGray4"
  | "systemGray5"
  | "systemGray6";
/** A CSS named color. Where a CSS name is also a SwiftUI color name, such as `red` or `gray`, it means the SwiftUI color. */
type CSSColorName =
  | "aliceblue"
  | "antiquewhite"
  | "aqua"
  | "aquamarine"
  | "azure"
  | "beige"
  | "bisque"
  | "black"
  | "blanchedalmond"
  | "blue"
  | "blueviolet"
  | "brown"
  | "burlywood"
  | "cadetblue"
  | "chartreuse"
  | "chocolate"
  | "coral"
  | "cornflowerblue"
  | "cornsilk"
  | "crimson"
  | "cyan"
  | "darkblue"
  | "darkcyan"
  | "darkgoldenrod"
  | "darkgray"
  | "darkgreen"
  | "darkgrey"
  | "darkkhaki"
  | "darkmagenta"
  | "darkolivegreen"
  | "darkorange"
  | "darkorchid"
  | "darkred"
  | "darksalmon"
  | "darkseagreen"
  | "darkslateblue"
  | "darkslategray"
  | "darkslategrey"
  | "darkturquoise"
  | "darkviolet"
  | "deeppink"
  | "deepskyblue"
  | "dimgray"
  | "dimgrey"
  | "dodgerblue"
  | "firebrick"
  | "floralwhite"
  | "forestgreen"
  | "fuchsia"
  | "gainsboro"
  | "ghostwhite"
  | "gold"
  | "goldenrod"
  | "gray"
  | "green"
  | "greenyellow"
  | "grey"
  | "honeydew"
  | "hotpink"
  | "indianred"
  | "indigo"
  | "ivory"
  | "khaki"
  | "lavender"
  | "lavenderblush"
  | "lawngreen"
  | "lemonchiffon"
  | "lightblue"
  | "lightcoral"
  | "lightcyan"
  | "lightgoldenrodyellow"
  | "lightgray"
  | "lightgreen"
  | "lightgrey"
  | "lightpink"
  | "lightsalmon"
  | "lightseagreen"
  | "lightskyblue"
  | "lightslategray"
  | "lightslategrey"
  | "lightsteelblue"
  | "lightyellow"
  | "lime"
  | "limegreen"
  | "linen"
  | "magenta"
  | "maroon"
  | "mediumaquamarine"
  | "mediumblue"
  | "mediumorchid"
  | "mediumpurple"
  | "mediumseagreen"
  | "mediumslateblue"
  | "mediumspringgreen"
  | "mediumturquoise"
  | "mediumvioletred"
  | "midnightblue"
  | "mintcream"
  | "mistyrose"
  | "moccasin"
  | "navajowhite"
  | "navy"
  | "oldlace"
  | "olive"
  | "olivedrab"
  | "orange"
  | "orangered"
  | "orchid"
  | "palegoldenrod"
  | "palegreen"
  | "paleturquoise"
  | "palevioletred"
  | "papayawhip"
  | "peachpuff"
  | "peru"
  | "pink"
  | "plum"
  | "powderblue"
  | "purple"
  | "rebeccapurple"
  | "red"
  | "rosybrown"
  | "royalblue"
  | "saddlebrown"
  | "salmon"
  | "sandybrown"
  | "seagreen"
  | "seashell"
  | "sienna"
  | "silver"
  | "skyblue"
  | "slateblue"
  | "slategray"
  | "slategrey"
  | "snow"
  | "springgreen"
  | "steelblue"
  | "tan"
  | "teal"
  | "thistle"
  | "tomato"
  | "turquoise"
  | "violet"
  | "wheat"
  | "white"
  | "whitesmoke"
  | "yellow"
  | "yellowgreen";
/** A color: a SwiftUI or UIKit system color name, a CSS named color, `transparent`, a hex color, or a CSS color function. */
export type Color =
  | NamedColor
  | SystemColor
  | CSSColorName
  | `#${string}`
  | `rgb(${string})`
  | `rgba(${string})`
  | `hsl(${string})`
  | `hsla(${string})`
  | `hwb(${string})`
  | `lab(${string})`
  | `lch(${string})`
  | `oklab(${string})`
  | `oklch(${string})`
  | `color(${string})`
  | `light-dark(${string})`;
type UnitPointName =
  | "center"
  | "top"
  | "bottom"
  | "leading"
  | "trailing"
  | "topLeading"
  | "topTrailing"
  | "bottomLeading"
  | "bottomTrailing";
type GradientStop =
  | Color
  | {
      /** The color of the stop. */
      color: Color;
      /** The position of the stop along the gradient, from 0 to 1. */
      location: number;
    };
/** One layer of a `boxshadow`. Lengths are in points. */
type BoxShadowLayer = {
  /** The color of the layer. Defaults to the foreground color. */
  color?: Color;
  /** The horizontal offset. */
  x?: number;
  /** The vertical offset. */
  y?: number;
  /** The CSS blur radius, which is twice the standard deviation of the blur. */
  blur?: number;
  /** How far the shape grows before it's blurred. A negative spread shrinks it. */
  spread?: number;
  /** Draws the layer inside the shape instead of outside it. */
  inset?: boolean;
};
/** A fill or foreground style: a color, a hierarchical style, a material, a color's gradient, or a gradient object. */
export type ShapeStyle =
  | Color
  | `${Color}.gradient`
  | "tertiary"
  | "quaternary"
  | "quinary"
  | "ultraThinMaterial"
  | "thinMaterial"
  | "regularMaterial"
  | "thickMaterial"
  | "ultraThickMaterial"
  | "bar"
  | {
      /** The stops of a linear gradient, from `start` to `end`. */
      linear: Array<GradientStop>;
      /** The point where the gradient starts, such as `topLeading`. */
      start?: UnitPointName;
      /** The point where the gradient ends, such as `bottomTrailing`. */
      end?: UnitPointName;
    }
  | {
      /** The stops of a radial gradient, which grows outward from `center`. */
      radial: Array<GradientStop>;
      /** The point the gradient is centered on, such as `center`. */
      center?: UnitPointName;
      /** The radius in points where the gradient starts. */
      startRadius?: number;
      /** The radius in points where the gradient ends. Required, because SwiftUI's radial gradients don't scale to the frame. */
      endRadius: number;
    }
  | {
      /** The stops of an angular gradient, which sweeps around `center`. */
      angular: Array<GradientStop>;
      /** The point the gradient sweeps around, such as `center`. */
      center?: UnitPointName;
      /** The angle in degrees where the sweep starts. */
      startAngle?: number;
      /** The angle in degrees where the sweep ends. */
      endAngle?: number;
    }
  | {
      /** The colors of a mesh gradient's points, row by row from the top-leading corner. SwiftUI blends the colors between neighboring points across the shape. */
      mesh: Array<Color>;
      /** The number of points in each row. At least 2. */
      width: number;
      /** The number of rows. Defaults to the number of colors divided by `width`. */
      height?: number;
      /** The position of each point as `[x, y]`, where `[0, 0]` is the top-leading corner and `[1, 1]` is the bottom-trailing corner, row by row. Defaults to an even grid. Move the inner points to bend the colors. */
      points?: Array<[number, number]>;
      /** The color outside the mesh. Moved edge points leave gaps, and this color shows through them. Defaults to `clear`. */
      background?: Color;
      /** Whether colors blend between the points with cubic interpolation, which hides the seams between the grid's cells. Defaults to `true`. With `false`, they blend linearly. */
      smooth?: boolean;
    };
type ShapeAttributes = Modifiers & {
  /** The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style. */
  fill?: ShapeStyle;
  /** The style of the shape's outline, centered on the shape's edge. */
  stroke?: ShapeStyle;
  /** The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`. */
  strokeborder?: ShapeStyle;
  /** The width of the outline in points. Defaults to 1. */
  linewidth?: number;
  /** The shape of the outline's ends: `butt`, `round`, or `square`. */
  linecap?: "butt" | "round" | "square";
  /** The shape of the outline's corners: `miter`, `round`, or `bevel`. */
  linejoin?: "miter" | "round" | "bevel";
  /** The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`. */
  dash?: Array<number>;
  /** The offset in points into the dash pattern where the outline starts. Defaults to 0. */
  dashphase?: number;
  /** How the fill decides which areas are inside the shape: `nonzero` or `evenodd`. */
  fillrule?: "nonzero" | "evenodd";
};
type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "soft-light"
  | "hard-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity"
  | "plus-lighter"
  | "plus-darker";
type SymbolVariant = "fill" | "slash" | "circle" | "square" | "rectangle";
type Edge = "top" | "bottom" | "leading" | "trailing";
/** One part of a transition: a name, or a move or push from an edge. */
export type TransitionPart =
  | "opacity"
  | "scale"
  | "slide"
  | "blur"
  | "move"
  | "push"
  | {
      /** Moves the element in from this edge and out toward it. */
      move: Edge;
    }
  | {
      /** Pushes the element in from this edge, and out toward the opposite edge. */
      push: Edge;
    }
  | {
      /** Grows the element in from this size and shrinks it back out to it, where `1` is its full size, such as `0.95` for a subtle zoom. */
      scale: number;
    };
/** A transition: one part, or an array of parts that play together. */
export type Transition = TransitionPart | Array<TransitionPart>;
type Curve =
  | "default"
  | "linear"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  | "spring"
  | "bouncy"
  | "snappy"
  | "interactiveSpring"
  | "timingCurve";
/** An animation: a curve name, or an object that sets the curve and its timing. `true` uses the default curve, and `false` turns the animation off. */
export type AnimationOptions =
  | boolean
  | Curve
  | {
      /** The animation curve. */
      type?: Curve;
      /** The length of the animation in milliseconds. */
      duration?: number;
      /** The bounce of a spring curve, from -1 to 1. */
      bounce?: number;
      /** The stiffness of a spring, in SwiftUI's units, such as `170`. Give it with `damping` to set a spring by its physical properties instead of `duration` and `bounce`. */
      stiffness?: number;
      /** The damping of a spring, in SwiftUI's units, such as `15`. A higher value settles the spring sooner. Give it with `stiffness`. */
      damping?: number;
      /** The mass of a spring set with `stiffness` and `damping`. Defaults to 1. */
      mass?: number;
      /** The delay before the animation starts, in milliseconds. */
      delay?: number;
      /** The speed multiplier of the animation. */
      speed?: number;
      /** A number of times to repeat the animation, or `true` to repeat it forever. */
      repeat?: boolean | number;
      /** Whether the animation reverses on each repeat. */
      autoreverses?: boolean;
      /** The control points of a `timingCurve`, given as `[x1, y1, x2, y2]`, the same as a CSS `cubic-bezier`. Required with `type: "timingCurve"`. */
      curve?: [number, number, number, number];
    };
type ButtonFeedback = Omit<Modifiers, "pressed" | "hovered">;
type RedactionReason = "placeholder" | "privacy" | "invalidated";
type ContainerAxes = "horizontal" | "vertical" | "both";

/** One part of an `ios:arrangement`. Its children are its content, stacked vertically. */
type ArrangementPart = {
  /** The share of the split that this part prefers, from 0 to 1, such as `0.3`. */
  ratio?: number;
  /** Keeps this part at its ideal size in a split: `true` for both directions, or `horizontal` or `vertical`. */
  fixedsize?: boolean | "horizontal" | "vertical";
  /** The size limits of this part in a split, in points: `minWidth`, `idealWidth`, and `maxWidth` for a side-by-side split, and `minHeight`, `idealHeight`, and `maxHeight` for a split one above the other. */
  splitsize?: {
    minWidth?: number;
    idealWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    idealHeight?: number;
    maxHeight?: number;
  };
  /** Sets which part the split sizes first. The higher priority goes first. Defaults to 0. */
  layoutpriority?: number;
  /** The edge this part moves to when an `overlay` arrangement puts its parts side by side: `top`, `bottom`, `leading`, or `trailing`. */
  overlayedge?: "top" | "bottom" | "leading" | "trailing";
  /** Runs when the part's place in the arrangement changes, with `zindex`, its layer in an `overlay` arrangement (higher is in front), and `axis`, the direction of the split, which is `horizontal`, `vertical`, or `null` when the parts aren't split. Use it to show less in a part that's behind or narrow. */
  onarrangementchange?: DetailHandler<{
    zindex: number;
    axis: "horizontal" | "vertical" | null;
  }>;
};
type ScrollRange = [number, number] | [number, number, number];
type NavigationTransition = {
  /** The `matchedtransitionsource` ID of the element to zoom from. */
  zoom: string | number;
};
type LayerAlignment =
  | "center"
  | "top"
  | "bottom"
  | "leading"
  | "trailing"
  | "topLeading"
  | "topTrailing"
  | "bottomLeading"
  | "bottomTrailing"
  | "leadingFirstTextBaseline"
  | "centerFirstTextBaseline"
  | "trailingFirstTextBaseline"
  | "leadingLastTextBaseline"
  | "centerLastTextBaseline"
  | "trailingLastTextBaseline"
  | CustomAlignment;
/** The name of a custom alignment, which starts with two dashes, such as `--value`. Set it as a stack's `alignment`, and the children line up where their `alignmentguide` puts it. A child without a guide lines up its leading or top edge. An app can use up to 16 custom names. */
export type CustomAlignment = `--${string}`;
type HorizontalAlignment =
  | "leading"
  | "center"
  | "trailing"
  | "listRowSeparatorLeading"
  | "listRowSeparatorTrailing"
  | CustomAlignment;
type VerticalAlignment =
  | "top"
  | "center"
  | "bottom"
  | "firstTextBaseline"
  | "lastTextBaseline"
  | CustomAlignment;
/** Sets where an alignment falls on an element. */
export type AlignmentGuide = {
  /** The alignment to set: a custom name such as `--value`, or a built-in one such as `leading` or `firstTextBaseline`. */
  id: HorizontalAlignment | VerticalAlignment;
  /** Where the alignment falls on this element: an edge or the center, such as `leading`, `center`, or `lastTextBaseline`, or a number of points from its leading or top edge. */
  at:
    | number
    | "leading"
    | "center"
    | "trailing"
    | "top"
    | "bottom"
    | "firstTextBaseline"
    | "lastTextBaseline";
};
type GridItemOptions = {
  /** The space in points between this column or row and the next one. */
  spacing?: number;
  /** The alignment of the content inside the column or row. */
  alignment?: LayerAlignment;
};
type GridItem =
  | (GridItemOptions & {
      /** A column or row of this fixed width in points. */
      fixed: number;
    })
  | (GridItemOptions & {
      /** As many columns or rows of at least this width in points as fit. */
      adaptive: number;
      /** The maximum width in points. */
      max?: number;
    })
  | (GridItemOptions & {
      /** The minimum width in points. */
      min?: number;
      /** The maximum width in points. */
      max?: number;
    });
type Pinned = "headers" | "footers" | "both";
/** A width and height in points. */
export type Size = {
  /** The width in points. */
  width: number;
  /** The height in points. */
  height: number;
};
/** A range of text in a field, as `start` and `end` offsets into its value, counted the way JavaScript string indices count. When they're equal, the range is the insertion point. */
export type TextRange = {
  /** The offset where the range starts. */
  start: number;
  /** The offset where the range ends, after the last selected character. */
  end: number;
};
/** The scroll position and sizes that `onscroll` receives, in points. */
export type ScrollGeometry = {
  /** The horizontal scroll offset from the leading edge. */
  x: number;
  /** The vertical scroll offset from the top edge. */
  y: number;
  /** The width of the visible area. */
  width: number;
  /** The height of the visible area. */
  height: number;
  /** The width of the scrollable content. */
  contentWidth: number;
  /** The height of the scrollable content. */
  contentHeight: number;
};
type ScrollOptions = {
  /** Whether the scroll indicators show: `automatic`, `visible`, `hidden`, or `never`, or a boolean where `false` hides them. `hidden` hides them where the system allows it, and `never` hides them even where the system would otherwise show them. */
  indicators?: boolean | "automatic" | "visible" | "hidden" | "never";
  /** When the content bounces past its edges: `automatic`, `always`, or `basedOnSize`, which bounces only when the content is larger than the view. */
  bounce?: "automatic" | "always" | "basedOnSize";
  /** The point the scroll starts at, as a unit point such as `bottom`, which suits a chat. */
  anchor?: UnitPointName;
  /** Runs as the content scrolls, with the scroll position and sizes in points, at most 30 times a second and always for the final position. To change how an element looks as it scrolls, use `scrolltransition` or `parallax`, which run in Swift on every frame. */
  onscroll?: DetailHandler<ScrollGeometry>;
  /** Runs when the user pulls to refresh. If it returns a promise, the spinner stays until the promise settles. The signal aborts when the view goes away before the refresh finishes, so pass it to `fetch` to cancel the request. */
  onrefresh?: DetailHandler<AbortSignal, Promise<unknown> | void>;
  /** Stops the content from scrolling, and keeps it in place. */
  scrolldisabled?: boolean;
  /** The `tag` of the row at the top of the scrolled content, or `null` when no tagged row is there. Set it to scroll that row to the top. Rows are the tagged elements inside, such as the children of the stack in a `scrollview` or the rows of an `sn-list`. */
  scrollid?: string | number | null;
  /** Keeps your state in sync with `scrollid`, in both directions. @bind scrollidchange */
  "bind:scrollid"?: string | number | null;
  /** Runs with the `tag` of the row at the top when the user scrolls a different row there, or with `null` when no tagged row is there. */
  onscrollidchange?: DetailHandler<string | number | null>;
  /** Runs when the scroll phase changes, with `phase`: `idle`, `tracking` (a finger is on the content), `interacting`, `decelerating`, or `animating`. */
  onscrollphase?: DetailHandler<ScrollPhaseValue>;
};
/** The payload of an `iframe`'s `onload`: the page that finished loading. */
export type WebPageLoad = {
  /** The URL of the page. */
  url: string;
  /** The page's title, or an empty string if it has none. */
  title: string;
};
/** The payload of `onscrollphase`: the scroll phase the content is in now. */
export type ScrollPhaseValue = {
  /** The phase: `idle`, `tracking`, `interacting`, `decelerating`, or `animating`. */
  phase: "idle" | "tracking" | "interacting" | "decelerating" | "animating";
};
/** The rows that moved in an `onmove` call: the positions they came from, and the position they moved to. */
export type RowMove = {
  /** The positions of the rows that moved, counted before the move. */
  from: Array<number>;
  /** The position the rows moved to, counted before the move. */
  to: number;
};
type RowEdits = {
  /** Runs when the user deletes rows, with the positions of the deleted rows among the element's children. */
  ondelete?: DetailHandler<Array<number>>;
  /** Runs when the user moves a row, with the rows that moved and the position they moved to. */
  onmove?: DetailHandler<RowMove>;
};
type ListSelection =
  | {
      /** Set to `false`, or leave it out, to allow only one selected row. */
      multiple?: false;
      /** The `tag` of the selected row, or `null` when nothing is selected. */
      selection?: string | number | null;
      /** Runs when the selection changes, with the selected row's `tag`, or `null`. */
      onselectionchange?: DetailHandler<string | number | null>;
      /** Keeps your state in sync with `selection`, in both directions. @bind selectionchange */
      "bind:selection"?: string | number | null;
    }
  | {
      /** Set to `true` to let the user select several rows. */
      multiple: true;
      /** The `tag`s of the selected rows. */
      selection?: Array<string | number>;
      /** Runs when the selection changes, with the array of selected `tag`s. */
      onselectionchange?: DetailHandler<Array<string | number>>;
      /** Keeps your state in sync with `selection`, in both directions. @bind selectionchange */
      "bind:selection"?: Array<string | number>;
    };
type Inset = number | boolean;
type Insets =
  | Inset
  | {
      /** The inset of the top edge, in points. */
      top?: Inset;
      /** The inset of the leading edge, in points. */
      leading?: Inset;
      /** The inset of the bottom edge, in points. */
      bottom?: Inset;
      /** The inset of the trailing edge, in points. */
      trailing?: Inset;
      /** The inset of the leading and trailing edges, in points. A shorthand for `leading` and `trailing`. */
      horizontal?: Inset;
      /** The inset of the top and bottom edges, in points. A shorthand for `top` and `bottom`. */
      vertical?: Inset;
    };
type MarginEdge = number | "auto";
type Margin =
  | MarginEdge
  | {
      /** The margin of the top edge, in points, or `"auto"`. */
      top?: MarginEdge;
      /** The margin of the leading edge, in points, or `"auto"`. */
      leading?: MarginEdge;
      /** The margin of the bottom edge, in points, or `"auto"`. */
      bottom?: MarginEdge;
      /** The margin of the trailing edge, in points, or `"auto"`. */
      trailing?: MarginEdge;
      /** The margin of the leading and trailing edges, in points, or `"auto"`. A shorthand for `leading` and `trailing`. */
      horizontal?: MarginEdge;
      /** The margin of the top and bottom edges, in points, or `"auto"`. A shorthand for `top` and `bottom`. */
      vertical?: MarginEdge;
    };
type Length = number | "infinity";
type Point = { x?: number; y?: number };
type TextEntry = {
  /** The text shown while the control is empty. */
  placeholder?: string;
  /** Sets the color of the placeholder text, such as a named color or a CSS color. If you leave it out, the placeholder uses the system's secondary color. */
  placeholdercolor?: ShapeStyle;
  /** Lets the user read, select, and copy the text but not change it, and as on the web, a read-only control skips validation. */
  readonly?: boolean;
  /** What the text is, such as `email`, `username`, `current-password`, `new-password`, or `one-time-code`, so the system can offer autofill. */
  autocomplete?: FullAutoFill;
  /** Sets how the text is capitalized: `off` or `none`, `on` or `sentences`, `words`, or `characters`. */
  autocapitalize?: "off" | "none" | "on" | "sentences" | "words" | "characters";
  /** Whether autocorrection is on: `on` or `off`. */
  autocorrect?: "on" | "off";
  /** Sets the keyboard to show: `text`, `decimal`, `numeric`, `tel`, `search`, `email`, or `url`. The `type` of an `input` already picks a keyboard, so set this only when you want to override it. @platform ios */
  inputmode?:
    | "text"
    | "decimal"
    | "numeric"
    | "tel"
    | "search"
    | "email"
    | "url";
  /** The label on the Return key: `enter`, `done`, `go`, `next`, `search`, or `send`. */
  enterkeyhint?: "enter" | "done" | "go" | "next" | "search" | "send";
  /** The fewest characters the text can have to pass validation. */
  minlength?: number;
  /** The most characters the user can type. */
  maxlength?: number;
  /** Shows a button with this label above the keyboard while the control has focus, such as `Done`, where tapping it hides the keyboard. @platform ios */
  donelabel?: string;
};
type TextField = TextEntry & {
  /** A regular expression that the whole text must match to pass validation, such as `[A-Z]{3}`. */
  pattern?: string;
  /** The look of the field: `automatic`, `plain`, or `roundedBorder`. */
  variant?: FieldVariant;
  /** Runs when the user presses Return or leaves the field after changing the text. */
  onchange?: EventHandler<Event, TextControlElement>;
};
type FormControl = HTMLModifiers & {
  /** The name of the control, which its `form`'s `onsubmit` data uses as the `name` key. */
  name?: string;
  /** Turns the control off, so the user can't change it. */
  disabled?: boolean;
  /** Requires a value, so the `form` doesn't submit while the control is empty. */
  required?: boolean;
  /** Runs when the control fails its constraints at submit, which stops the `form` from submitting, with the message in the control's `validationMessage`. */
  oninvalid?: EventHandler<Event, ControlElement>;
};
type TextValue = {
  /** The text in the field. Leave it out to let the field keep whatever the user types. */
  value?: string;
  /** Keeps your state in sync with `value`, in both directions. @bind input */
  "bind:value"?: string;
  /** Milliseconds to wait after the user stops typing before `oninput` runs. Defaults to 0, which runs it on every keystroke. */
  debounce?: number;
  /** Runs on each keystroke, or after the `debounce` delay, with the new text in `currentTarget.value`. */
  oninput?: EventHandler<InputEvent, TextControlElement>;
};
type NumberFormat = Pick<
  Intl.NumberFormatOptions,
  "currency" | "minimumFractionDigits" | "maximumFractionDigits"
> & { style?: "decimal" | "percent" | "currency" };
type TextSelectable = {
  /** The selected text, or the insertion point when `start` and `end` are equal. Set it to move the cursor or select part of the text, such as `{ start: 0, end: value.length }` to select everything. */
  selection?: TextRange;
  /** Keeps your state in sync with `selection`, in both directions. @bind selectionchange */
  "bind:selection"?: TextRange;
  /** Runs when the user moves the insertion point or changes the selection, with the new range in `currentTarget.selectionStart` and `selectionEnd`. */
  onselectionchange?: EventHandler<Event, TextControlElement>;
};
type BarVisibility = boolean | "automatic" | "visible" | "hidden";
type ToolbarPlacement =
  | "leading"
  | "trailing"
  | "bottom"
  | "principal"
  | "status"
  | "keyboard"
  | "navigation"
  | "primaryAction"
  | "secondaryAction"
  | "confirmationAction"
  | "cancellationAction"
  | "destructiveAction"
  | "automatic";
/** A height a presentation can rest at: `medium`, `large`, `{ fraction }` for a fraction of the screen such as `{ fraction: 0.25 }`, or `{ points }` for a fixed height such as `{ points: 300 }`. @platform ios */
type Detent =
  | "medium"
  | "large"
  | {
      /** The height as a fraction of the screen, from 0 to 1. */
      fraction: number;
    }
  | {
      /** The height in points. */
      points: number;
    };
type ColumnWidth = number | { min?: number; ideal?: number; max?: number };
type SplitVisibility = "automatic" | "all" | "doubleColumn" | "detailOnly";
type SplitColumn = "sidebar" | "content" | "detail";

type PhotosFilter =
  | "images"
  | "videos"
  | "livePhotos"
  | "screenshots"
  | "screenRecordings"
  | "slomoVideos"
  | "timelapseVideos"
  | "cinematicVideos"
  | "panoramas"
  | "depthEffectPhotos"
  | "bursts";
/** A token in an `sn-search` field: a plain string, or an object with a `label`, and optionally an `id` and `symbol`. */
export type SearchToken =
  | string
  | {
      /** A unique identifier for the token. */
      id?: string | number;
      /** The text shown on the token. */
      label: string;
      /** The SF Symbol name shown on the token. @platform ios */
      symbol?: string;
    };
/** A scope button for an `sn-search` field: a string, or an object with a `value` and an optional `title`. */
export type SearchScope =
  | string
  | {
      /** The value that `scope` and `onscopechange` use for this scope. */
      value: string;
      /** The text shown on the scope button. Defaults to `value`. */
      title?: string;
    };
type PresentationOptions = {
  /** The heights the user can drag the presentation to: `medium`, `large`, `{ fraction }` such as `{ fraction: 0.25 }`, or `{ points }` such as `{ points: 300 }`. Defaults to `large`. @platform ios */
  detents?: Array<Detent>;
  /** Shows the drag handle at the top: `visible`, `hidden`, or `automatic`, or a boolean. @platform ios */
  dragindicator?: BarVisibility;
  /** Whether the user can dismiss the presentation by swiping it away. Set it to `false` to keep it open. */
  dismissible?: boolean;
  /** Whether the user can use the content behind the presentation: `true`, `false`, or a detent such as `{ fraction: 0.25 }` to allow it only up to that height. */
  backgroundinteraction?:
    | boolean
    | "automatic"
    | "enabled"
    | "disabled"
    | Detent;
  /** The corner radius of the presentation in points. */
  cornerradius?: number;
  /** What a swipe on the presentation's scrollable content does when the presentation has more than one detent: `resizes` grows or shrinks the presentation first, and `scrolls` scrolls the content. Defaults to `automatic`. */
  contentinteraction?: "automatic" | "resizes" | "scrolls";
  /** The background behind the content: a color, material, or gradient, `clear` for none, or `{ glass }` for a Liquid Glass background (`regular` or `clear` on iOS 26, and a material before that). @platform ios */
  presentationbackground?:
    | ShapeStyle
    | "clear"
    | { glass?: "regular" | "clear" };
  /** Runs with `false` when the user dismisses the presentation, so you can update your state. */
  onpresentedchange?: DetailHandler<boolean>;
  /** Presents the element while the bound value is true, and sets the value to false when the user dismisses it. @bind presentedchange */
  "bind:presented"?: boolean;
};
/** A TipKit tip that `ios:tip` and `popovertip` show. */
export type Tip = {
  /** Identifies the tip. TipKit remembers by this `id` that the user closed the tip, and doesn't show it again. */
  id: string;
  /** The title of the tip. */
  title: string;
  /** A sentence or two under the title. */
  message?: string;
  /** An SF Symbol shown beside the tip, such as `star`. */
  symbol?: string;
  /** Buttons at the bottom of the tip. Each one runs `ontipaction` with its `id`, or with its `title` when it has no `id`. */
  actions?: Array<{ id?: string; title: string }>;
  /** The edge the tip's arrow points from: `top`, `bottom`, `leading`, or `trailing`. A `popovertip` points from the top by default, and an `ios:tip` shows an arrow only when `edge` is set. */
  edge?: "top" | "bottom" | "leading" | "trailing";
  /** Set to `true` once the user does what the tip suggests. TipKit then hides the tip for good. */
  invalidated?: boolean;
};
/** The column an `sn-table` is sorted by: the column's `id`, or its position when it has none, and the direction. */
export type TableSort = {
  /** The column's `id`, or its position counting from 0. */
  column: string | number;
  /** `forward` for ascending order, or `reverse` for descending. */
  order: "forward" | "reverse";
};
type FieldVariant = "automatic" | "plain" | "roundedBorder";
type ClipShape =
  | "rectangle"
  | "circle"
  | "capsule"
  | "ellipse"
  | number
  | {
      /** The radius in points of the top leading corner. */
      topLeading?: number;
      /** The radius in points of the top trailing corner. */
      topTrailing?: number;
      /** The radius in points of the bottom leading corner. */
      bottomLeading?: number;
      /** The radius in points of the bottom trailing corner. */
      bottomTrailing?: number;
    }
  | {
      /** SVG path data for the shape. */
      d: string;
      /** The SVG `viewBox` that the path scales to fit. */
      viewBox?: string;
    };
type EdgeSet = Edge | "all" | "horizontal" | "vertical";
type SafeAreaIgnoring =
  | boolean
  | "container"
  | "keyboard"
  | EdgeSet
  | Array<EdgeSet>
  | {
      /** The safe area regions to extend under: `all`, `container`, or `keyboard`. */
      regions?: "all" | "container" | "keyboard";
      /** The edges to extend under, as an edge, an array of edges, `all`, `horizontal`, or `vertical`. */
      edges?: EdgeSet | Array<EdgeSet>;
    };
type AccessibilityTrait =
  | "button"
  | "header"
  | "link"
  | "image"
  | "selected"
  | "modal"
  | "toggle"
  | "staticText"
  | "searchField"
  | "summaryElement"
  | "updatesFrequently"
  | "playsSound"
  | "startsMediaSession"
  | "keyboardKey"
  | "allowsDirectInteraction"
  | "causesPageTurn";
type DynamicTypeSize = HostEnvironment["dynamicTypeSize"];
type SensoryFeedback =
  | "success"
  | "warning"
  | "error"
  | "selection"
  | "increase"
  | "decrease"
  | "start"
  | "stop"
  | "alignment"
  | "levelChange"
  | "impact"
  | {
      /** The weight of the impact: `light`, `medium`, or `heavy`. */
      weight?: "light" | "medium" | "heavy";
      /** How rigid the impact feels: `rigid`, `solid`, or `soft`. */
      flexibility?: "rigid" | "solid" | "soft";
      /** The strength of the impact, from 0 to 1. */
      intensity?: number;
    };
/** The effects that `phases` and `keyframes` animate. They apply on top of the element's own modifiers. */
type SequenceEffects = {
  /** The opacity, from 0 to 1. Defaults to 1. */
  opacity?: number;
  /** The scale around the element's center. Defaults to 1. */
  scale?: number;
  /** The blur radius in points. Defaults to 0. */
  blur?: number;
  /** The rotation in degrees. Defaults to 0. */
  rotation?: number;
  /** The horizontal offset in points. Defaults to 0. */
  x?: number;
  /** The vertical offset in points. Defaults to 0. */
  y?: number;
  /** The brightness change, from -1 to 1. Defaults to 0. */
  brightness?: number;
};
/** One step of `phases`: the effects at that step, and the `animation` curve that leads into it. */
type PhaseStep = SequenceEffects & { animation?: AnimationOptions };
/** One keyframe of a track: the `value` to reach, how many milliseconds it takes (`duration`), and its `curve`. `cubic`, the default, moves smoothly through the keyframes, `linear` moves at a constant speed, `spring` springs toward the value, and `move` jumps to it. */
type Keyframe = {
  value: number;
  duration: number;
  curve?: "linear" | "cubic" | "spring" | "move";
};
type ShaderArgument =
  | number
  | [number, number]
  | [number, number, number]
  | [number, number, number, number]
  | "time"
  | "bounds"
  | { color: Color }
  | { floats: Array<number> };
type GesturePoint = { x: number; y: number };
type GesturePhase = "changed" | "ended";
/** A rectangle in points: its top-left corner and its size. */
export type Rect = Size & {
  /** The distance of the left edge from the left of the window, in points. */
  x: number;
  /** The distance of the top edge from the top of the window, in points. */
  y: number;
};
/** The payload of `ontap`: where the tap landed, in points from the element's top-left corner. A tap on a span, such as a `span` inside a `p` inside a `p`, also gets the span's bounds. */
export type TapValue = GesturePoint & {
  /** The span's bounds in window coordinates. Only a span gets it. */
  rect?: Rect;
  /** The span's bounds on each of its lines, in window coordinates, so a span that wraps onto two lines has two. Only a span gets it. */
  rects?: Array<Rect>;
};
/** The payload of `onhover`: the pointer's phase, and its position in points unless the phase is `exit`. */
export type HoverValue = {
  /** `enter` when the pointer arrives, `move` while it moves over the element, and `exit` when it leaves. */
  phase: "enter" | "move" | "exit";
  /** The pointer's `{ x, y }` in the element's coordinates. */
  location?: GesturePoint;
  /** The span's bounds in window coordinates. Only a span gets it, and not on `exit`. */
  rect?: Rect;
  /** The span's bounds on each of its lines, in window coordinates. Only a span gets it, and not on `exit`. */
  rects?: Array<Rect>;
};
/** The payload of `ondrag`: the drag's phase, positions in points, and velocity in points per second. */
export type DragValue = {
  /** `changed` while the finger moves, and `ended` when it lifts. */
  phase: GesturePhase;
  /** The current position of the finger in the element's coordinates. */
  location: GesturePoint;
  /** The position where the drag started. */
  start: GesturePoint;
  /** The distance the finger has moved since the drag started. */
  translation: GesturePoint;
  /** The speed of the finger in points per second. */
  velocity: GesturePoint;
  /** Where the drag would end if the finger kept moving at its current speed and slowed down. */
  predictedEnd: GesturePoint;
};
/** A value that survives a trip through JSON: `null`, a boolean, a number, a string, or an array or object of these. */
export type JSONValue =
  | null
  | boolean
  | number
  | string
  | Array<JSONValue>
  | { [key: string]: JSONValue };
/** The payload of `ondrop`: the dropped values, and where they landed. */
export type DropValue = {
  /** The dropped values. Each one is the `draggable` value of an element in this app, or a string for text or a link from another app. */
  items: Array<JSONValue>;
  /** Where the values landed, in points from the element's top-left corner. */
  location: GesturePoint;
};
type KeyName =
  | "return"
  | "escape"
  | "delete"
  | "deleteforward"
  | "tab"
  | "space"
  | "up"
  | "down"
  | "left"
  | "right"
  | "home"
  | "end"
  | "pageup"
  | "pagedown"
  | "clear"
  | (string & {});
/** The payload of `onkeypress`: the key, the text it types, the modifier keys held down, and the phase. */
export type KeyPressValue = {
  /** The key's name, such as `left`, `return`, or `escape`, or the character on the key, such as `a`. */
  key: KeyName;
  /** The text the key types with the modifiers held down, such as `A` with Shift. */
  characters: string;
  /** The modifier keys held down: `cmd`, `shift`, `option`, or `ctrl`. */
  modifiers: Array<"cmd" | "shift" | "option" | "ctrl">;
  /** `down` when the key goes down, and `repeat` while it's held. */
  phase: "down" | "repeat";
};
/** The payload of `onmagnify`: the pinch's phase, its magnification, and its velocity. */
export type MagnifyValue = {
  /** `changed` while the pinch continues, and `ended` when the fingers lift. */
  phase: GesturePhase;
  /** The scale of the pinch relative to its start. */
  magnification: number;
  /** The rate of change of the magnification per second. */
  velocity: number;
};
/** The payload of `onrotate`: the rotation's phase, its angle, and its velocity. */
export type RotateValue = {
  /** `changed` while the rotation continues, and `ended` when the fingers lift. */
  phase: GesturePhase;
  /** The angle of the rotation in degrees since it started. */
  degrees: number;
  /** The rate of rotation in degrees per second. */
  velocity: number;
};
/** The attributes that every element accepts, mapped to SwiftUI view modifiers. */
type Modifiers = {
  /** Tailwind CSS utility classes, such as `p-4 bg-white dark:bg-neutral-800`, that set this element's attributes. They're resolved at build time, and explicit attributes on the element take precedence. Utilities without a native equivalent produce a build warning. See [Tailwind CSS](tailwind.md). */
  class?: string;
  /** CSS declarations, such as `padding: 8px; background-color: #eee`, that set this element's attributes. A fixed string compiles at build time, and a value that changes, such as `style="width: {w}px"` or a `style:` directive, maps at run time. Explicit attributes on the element take precedence, and declarations without a native equivalent produce a warning. See [Styling](styling.md). */
  style?: string;
  /** Pads the element. A number pads every edge by that many points, an object such as `{ horizontal: 20, top: 4 }` pads each edge separately, and a bare `padding` adds 16 points. A negative value works as it does in SwiftUI: the element's frame shrinks by that much, and content that fills the space it's offered, such as a shape, draws that far past the frame. Use it for shadows and backgrounds that spread beyond their element. */
  padding?: Insets;
  /** The space outside the element, in points. A number sets every edge, and an object such as `{ horizontal: 16, top: 4 }` sets each edge separately. An edge can also be `"auto"`, which shares the free space and centers the element along that axis, so `margin="auto"` centers it on both axes. Margin sits outside the background, border, and shadow, unlike padding. */
  margin?: Margin;
  /** Makes the element a query container for @container classes, with the width it is laid out at. An empty string is the unnamed container, and any other value names it. The @container class sets this. */
  container?: string;
  /** How a width or height is measured. `border-box` counts the padding and border inside the size, as CSS does, and `content-box` adds them outside it. The sizing classes set `border-box`, and the default is `content-box`. */
  boxsizing?: "content-box" | "border-box";
  /** The text style, which follows Dynamic Type, such as `headline` or `caption`. Applies to all the text inside the element. */
  font?: Font;
  /** The PostScript name of a font to use instead of a system font, such as `Georgia-Bold`. With `size`, the font has that fixed size. With `font`, the size scales with Dynamic Type relative to that text style. @platform ios */
  fontname?: string;
  /** PostScript names of fonts to try, in order, for characters that `fontname` doesn't have, such as an Arabic font for Arabic text. Each fallback is used when the font before it lacks the character. @platform ios */
  fontfallbacks?: Array<string>;
  /** A font size in points. Without `fontname`, it's a fixed size, like `.system(size:)`, and it doesn't follow Dynamic Type. When an element has both, it replaces `font`, and development builds warn. With `fontname` and `font`, it's the base size that scales with Dynamic Type relative to that text style. */
  size?: number;
  /** The font design: `default`, `rounded`, `serif`, or `monospaced`. */
  design?: "default" | "rounded" | "serif" | "monospaced";
  /** The font weight, from `ultraLight` through `black`. */
  weight?: Weight;
  /** Draws the text in italics. */
  italic?: boolean;
  /** The foreground style of the content, such as a named color, a CSS color, or a gradient. */
  color?: ShapeStyle;
  /** The tint of the controls inside the element. Takes a color only. */
  tint?: Color;
  /** The size of the controls inside the element: `mini`, `small`, `regular`, `large`, or `extraLarge`. */
  controlsize?: "mini" | "small" | "regular" | "large" | "extraLarge";
  /** Changes the case of the text in the element and its children: `uppercase`, `lowercase`, `capitalize` (the first letter of each word), or `none` to turn off a case set by an enclosing element. It changes how the text is drawn; the text itself stays the same. `capitalize` applies to `p`, `h1` to `h6`, and `span` elements, including those inside labels. */
  textcase?: "uppercase" | "lowercase" | "capitalize" | "none";
  /** Sizes the SF Symbols in the element and its children relative to the font: `small`, `medium` (the default), or `large`. Label and button icons take it too. */
  imagescale?: "small" | "medium" | "large";
  /** The background style, such as a color, a material, or a gradient, drawn behind the element. */
  background?: ShapeStyle;
  /** Rounds the corners of the element to this radius in points. */
  radius?: number;
  /** The style of the corners that `radius` rounds, and of the corners of `roundedrectangle`, `unevenroundedrectangle`, and `capsule`: `"continuous"` (the default, Apple's smooth squircle curve) or `"circular"` (quarter-circle arcs). */
  cornerstyle?: "continuous" | "circular";
  /** The opacity of the element, from 0 (transparent) to 1 (opaque). Defaults to 1. */
  opacity?: number;
  /** Adds brightness to the element, from -1 (darker) to 1 (brighter). Defaults to 0, which leaves the element unchanged. */
  brightness?: number;
  /** Multiplies the colors of the element by this color, which darkens or tints the element. Takes a color only. */
  colormultiply?: Color;
  /** Removes color from the element, from 0 (unchanged, the default) to 1 (fully gray). `true` means 1. */
  grayscale?: number | boolean;
  /** Scales how vivid the element's colors are. 0 removes all color, 1 (the default) leaves them unchanged, and values above 1 make them more vivid. */
  saturation?: number;
  /** Scales the difference between the element's light and dark colors. 0 turns every color into the same gray, 1 (the default) leaves them unchanged, and values above 1 raise the contrast. */
  contrast?: number;
  /** Shifts every color of the element around the color wheel by this many degrees, so 120 turns red into green. Defaults to 0. */
  huerotation?: number;
  /** Inverts every color of the element, so white becomes black and red becomes cyan. */
  colorinvert?: boolean;
  /** Turns the element into a black mask whose opacity follows the brightness of each color: white becomes opaque black, and black becomes transparent. */
  luminancetoalpha?: boolean;
  /** How the element's colors blend with the views behind it, such as `multiply` or `screen`. Defaults to `normal`. */
  blendmode?: BlendMode;
  /** Draws the element and its children as one layer before blending, so `opacity` and `blendmode` apply to the group as a whole. */
  compositinggroup?: boolean;
  /** Draws the element's content into one offscreen image with Metal before showing it, like SwiftUI's `drawingGroup`. This speeds up complex drawing, such as hundreds of shapes, but cuts off anything drawn outside the element's frame, such as an offset child. The element's own background, shadows, and transforms are drawn outside the image, so they aren't cut off. */
  drawinggroup?: boolean;
  /** Animates the element's position and size as one unit, like SwiftUI's `geometryGroup`, so its children are laid out inside its current animated frame. A child that appears while the element grows then moves with it, instead of jumping to where it ends up. */
  geometrygroup?: boolean;
  /** Brightens the element by multiplying its colors by one plus this amount, like CSS's `brightness()` filter, so 0.125 adds an eighth of each color again and leaves the alpha alone. Unlike `brightness`, which adds the same amount to every color, dark colors change less than light ones. The content is drawn once. */
  lighten?: number;
  /** The look of this element while it's pressed, or while an enclosing element that tracks presses is pressed. A `button` tracks presses, and so does any element with an `ontap`, `onlongpress`, or `ondrag` handler. Any modifier here overrides the same attribute on this element while the press lasts, such as `background`, `radius`, `border`, `shadow`, `colormultiply`, `scale`, `opacity`, `brightness`, or `color`. Set a value to `false` to remove it, such as `shadow: false`. `animation` sets how the change is animated, both when the press starts and when it ends. On a `button`, the same overrides apply to the label's direct children, and a child's own `pressed` value wins over them. */
  pressed?: ButtonFeedback;
  /** The look of this element while the pointer is over it, or over an enclosing element that tracks presses. It takes the same values as `pressed`, and `pressed` wins while both apply. */
  hovered?: ButtonFeedback;
  /** A fixed width in points. */
  width?: number;
  /** A fixed height in points. */
  height?: number;
  /** The height in points of one line of text, as CSS `line-height` sets it on the web. Text that fits on one line gets exactly this height, centered in it, and text that wraps gets its own height, or this one if that's taller. Within a point of its ideal width, the text keeps its ideal width, so that pixel rounding at fractional font sizes doesn't push its last letter onto a second line. */
  linebox?: number;
  /** The minimum width in points, or `infinity` to fill the available width. */
  minwidth?: Length;
  /** The ideal width in points, or `infinity`, used as the preferred size in a flexible frame. */
  idealwidth?: Length;
  /** The maximum width in points, or `infinity` to grow to fill the available width. */
  maxwidth?: Length;
  /** The minimum height in points, or `infinity` to fill the available height. */
  minheight?: Length;
  /** The ideal height in points, or `infinity`, used as the preferred size in a flexible frame. */
  idealheight?: Length;
  /** The maximum height in points, or `infinity` to grow to fill the available height. */
  maxheight?: Length;
  /** Where the content sits inside a flexible frame, such as `center` or `topLeading`. */
  framealignment?: LayerAlignment;
  /** The ratio of width to height that the element keeps. */
  aspectratio?: number;
  /** Keeps the element at its ideal size instead of letting its parent shrink it: `true` for both axes, or `horizontal` or `vertical`. */
  fixedsize?: boolean | "horizontal" | "vertical";
  /** The priority the element has when its parent doesn't have room for every child. Higher values keep their size first. */
  layoutpriority?: number;
  /** Grows the element along its parent stack's direction to fill the space left over, like CSS `flex-grow`. It grows wider in an `hstack` and taller in a `vstack`, and does nothing elsewhere. Tailwind's `flex-1` and `grow` set it. */
  grow?: boolean;
  /** Set to `false` to keep the element at its ideal size along its parent stack's direction, like CSS `flex-shrink: 0`. Tailwind's `shrink-0` sets it. */
  shrink?: boolean;
  /** Sets where an alignment falls on this element, like SwiftUI's `alignmentGuide`. The stack around it lines its children up on that point. Pass an array to set up to four guides on each axis. */
  alignmentguide?: AlignmentGuide | Array<AlignmentGuide>;
  /** Sizes the element relative to the nearest container around it, such as a scroll view or the window, like SwiftUI's `containerRelativeFrame`. `true` matches the container's width, and `vertical` or `both` selects the other axes. An object splits the container into columns or scales it by a fraction, such as `{ fraction: 0.8 }` for 80% of the width. The size includes the element's padding and border. */
  containerrelativeframe?:
    | true
    | ContainerAxes
    | {
        /** The axes to size: `horizontal` (the default), `vertical`, or `both`. */
        axes?: ContainerAxes;
        /** The number of columns to split the container into. Defaults to 1. */
        count?: number;
        /** The number of columns the element covers. Defaults to 1. */
        span?: number;
        /** The space in points between columns. Defaults to 0. */
        spacing?: number;
        /** Scales the size by this fraction, such as 0.8 for 80% of the container. Defaults to 1. */
        fraction?: number;
        /** Where the content sits inside the frame. Defaults to `center`. */
        alignment?: LayerAlignment;
      };
  /** Whether the element responds to touches and the pointer. Set it to `false` to let touches pass through it to the views behind. */
  hittestable?: boolean;
  /** Moves the element by `{ x, y }` points without changing the layout around it. */
  offset?: Point;
  /** Places the element's center at `{ x, y }` points in its parent's coordinate space. */
  position?: Point;
  /** Rotates the element by a number of degrees around `rotationanchor`. */
  rotation?: number;
  /** The point the element rotates around, as a unit point such as `center` or `topLeading`. Defaults to `center`. */
  rotationanchor?: UnitPointName;
  /** Scales the element by a number, or by `{ x, y }` for each axis, around `scaleanchor`. */
  scale?: number | Point;
  /** The point the element scales around, as a unit point such as `center`. Defaults to `center`. */
  scaleanchor?: UnitPointName;
  /** Animates the element through a list of steps, like SwiftUI's `phaseAnimator`. An array loops while the element is on screen. `{ steps, trigger }` runs through the steps once each time `trigger` changes, and then rests on the first step. Swift runs the animation, so no JavaScript runs on each frame. */
  phases?:
    | Array<PhaseStep>
    | { steps: Array<PhaseStep>; trigger?: string | number | boolean };
  /** Animates each effect along its own track of keyframes, like SwiftUI's `keyframeAnimator`. Each effect, such as `scale` or `x`, takes an array of keyframes. The tracks play once each time `trigger` changes, or loop when there's no `trigger`. Swift runs the animation, so no JavaScript runs on each frame. */
  keyframes?: { [Effect in keyof SequenceEffects]?: Array<Keyframe> } & {
    trigger?: string | number | boolean;
  };
  /** Runs a Metal shader on the element, like SwiftUI's `colorEffect`, `distortionEffect`, and `layerEffect`. `function` names a `[[ stitchable ]]` function in the app's Metal library. The JavaScript side only names the function and passes its arguments, and the shader runs on the GPU. */
  shader?: {
    /** The name of a `[[ stitchable ]]` function in the app's Metal library. */
    function: string;
    /** How SwiftUI applies the function: `color` (the default) changes each pixel's color, `distortion` moves where each pixel is drawn from, and `layer` can sample the element's rendered pixels anywhere. Each type expects its own function signature. */
    type?: "color" | "distortion" | "layer";
    /** The arguments after the ones that SwiftUI passes. A number is a `float`, an array of 2 to 4 numbers is a `float2` to `float4`, `{ color }` is a `half4` color, `{ floats }` is a `float` array, `"bounds"` is the element's bounding rectangle as a `float4`, and `"time"` is the seconds since the element appeared. Passing it redraws the element on every frame. */
    arguments?: Array<ShaderArgument>;
    /** For `distortion` and `layer`, the farthest distance in points that the function moves or samples a pixel from, so SwiftUI draws enough of the element. Takes a number or `{ width, height }`. Defaults to 0. */
    maxSampleOffset?: number | Size;
    /** The name of a `.metallib` file in the app bundle, without the extension. Defaults to `default`, the library that Xcode builds from the app target's `.metal` files. */
    library?: string;
  };
  /** Changes the element as it scrolls into and out of view, like SwiftUI's `scrollTransition`. Swift computes each frame, so no JavaScript runs while the user scrolls. Each effect takes `[edge, identity]`: its value when the element sits at the edge of the scroll view, and its value when the element is in view, such as `opacity: [0, 1]`. Pass `[top, identity, bottom]` for different values at the top or leading edge and at the bottom or trailing edge. */
  scrolltransition?: {
    /** The opacity, from 0 to 1. */
    opacity?: ScrollRange;
    /** The scale, where 1 is the element's own size. */
    scale?: ScrollRange;
    /** The blur radius in points. */
    blur?: ScrollRange;
    /** The rotation in degrees. */
    rotation?: ScrollRange;
    /** The horizontal offset in points. */
    x?: ScrollRange;
    /** The vertical offset in points. */
    y?: ScrollRange;
    /** The added brightness, from -1 to 1. */
    brightness?: ScrollRange;
    /** The scroll axis to follow: `horizontal` or `vertical`. Defaults to the axis of the scroll view. */
    axis?: "horizontal" | "vertical";
    /** Animates to the edge or identity values when the element crosses the threshold, instead of following the scroll position. */
    animated?: boolean;
    /** How much of the element must be visible, from 0 to 1, before it counts as in view. */
    threshold?: number;
  };
  /** Moves the element against the scroll by a fraction of the distance it has scrolled from the top or leading edge of its scroll view, like a `visualEffect` offset in SwiftUI. With `factor: 0.2`, the element lags 20% behind the scroll. A negative factor moves it ahead. Swift computes each frame, so no JavaScript runs while the user scrolls. */
  parallax?: {
    /** The axis to move along: `vertical` (the default) or `horizontal`. */
    axis?: "horizontal" | "vertical";
    /** The fraction of the scroll distance the element moves in the opposite direction. */
    factor: number;
  };
  /** The stacking order of the element among its siblings. Higher values draw in front. */
  zindex?: number;
  /** Clips the element to a shape: `rectangle`, `circle`, `capsule`, `ellipse`, a corner radius in points, an object with corner radii, or an SVG path as `{ d, viewBox }`. */
  clipshape?: ClipShape;
  /** Clips the element's content to its frame, so a child that's scaled, offset, or larger than the element is cut off at the frame's edges. To clip to another shape, use `clipshape`. */
  clipped?: boolean;
  /** Extends the element into the safe area around it on iOS 26 and later, with a mirrored, blurred copy of the element, like SwiftUI's `backgroundExtensionEffect`. Use it on a hero image under a sidebar or a navigation bar. Earlier iOS versions draw the element without it. */
  backgroundextensioneffect?: boolean;
  /** The shape that responds to taps, using the same values as `clipshape`. */
  contentshape?: ClipShape;
  /** Draws a border in a color, or as `{ color, width }`, where `width` is in points and defaults to 1. */
  border?: Color | { color?: ShapeStyle; width?: number };
  /** Draws a ring around the element, outside its bounds, in `color` (the current color by default) with the given `width` in points. The ring takes no space in the layout, as a CSS ring doesn't. The ring-* classes set this. */
  ring?: { width: number; color?: ShapeStyle };
  /** Draws a shadow. A number sets the blur radius, and an object sets the `color`, `radius`, `x`, and `y` of the shadow in points. `false` draws no shadow, which removes the shadow that a button's label has. */
  shadow?:
    | false
    | number
    | {
        /** The color of the shadow. */
        color?: Color;
        /** The blur radius of the shadow in points. */
        radius?: number;
        /** The horizontal offset of the shadow in points. */
        x?: number;
        /** The vertical offset of the shadow in points. */
        y?: number;
      };
  /** Draws CSS box shadows: one layer, or a list of layers with the first on top. The element's shape casts each layer: its `clipshape`, or a rectangle with the corners that `radius` sets. A layer is drawn outside the shape, or inside it with `inset: true`, above the background and below the content. `blur` is a CSS blur radius, which is twice the standard deviation of the blur, and `spread` grows the shape, or shrinks it when it's negative. A layer without a `color` uses the foreground color, as in CSS. `false` draws no box shadow. Unlike `shadow`, a box shadow follows the element's shape, not its content. */
  boxshadow?: false | BoxShadowLayer | Array<BoxShadowLayer>;
  /** Blurs the element by this radius in points. */
  blur?: number;
  /** Hides the element but keeps its space in the layout. */
  hidden?: boolean;
  /** Takes the element out of the layout, as CSS `display: none` does. */
  removed?: boolean;
  /** Disables every control inside the element. */
  disabled?: boolean;
  /** Lets the element extend under the safe area: `true` for every edge, `keyboard` or `container` for only that region, an edge, an array of edges, or `{ regions, edges }`. */
  ignoressafearea?: SafeAreaIgnoring;
  /** Adds space to the safe area that the element's content sees, like SwiftUI's `safeAreaPadding`. It takes the same values as `padding`. Unlike `padding` on a scroll view, the content still scrolls into the extra space, so `{ horizontal: 20 }` on a horizontal `scrollview` starts the first item 20 points in and lets items scroll to the edge. */
  safeareapadding?: Insets;
  /** Insets the content of a `scrollview` or `sn-list`, or of the scroll views and lists inside the element, like SwiftUI's `contentMargins`. It takes the same values as `padding` and sets only the edges you give, so `{ top: 24 }` keeps a list's default side margins. The scroll indicators stay at the edges. */
  contentmargins?: Insets;
  /** Animates the element's children as they're added, removed, or reordered, using the curve from `animation`. */
  animated?: boolean;
  /** The animation curve for `animated` and `transition`: a curve name, or an object with `type`, `duration`, `delay`, `bounce`, `speed`, `repeat`, and `autoreverses`. `true` uses the default curve, and `false` turns the animation off. */
  animation?: AnimationOptions;
  /** Turns off animations for the element and everything inside it, so its changes happen at once. */
  disablesanimations?: boolean;
  /** How text and symbols inside the element change, like SwiftUI's `contentTransition`. `numeric` rolls the digits of a counter up or down, `symbol` replaces an `sn-icon` with its replace effect, `interpolate` blends the glyphs, `opacity` crossfades, and `identity` switches at once. The element animates its own content changes with its `animation` curve, so you don't need `withAnimation`. */
  contenttransition?:
    | "identity"
    | "opacity"
    | "interpolate"
    | "numeric"
    | "symbol";
  /** The transition that plays when the element is added and removed: a part such as `scale`, or an array of parts that play together, such as `[{ move: "top" }, "opacity"]`. */
  transition?: Transition;
  /** The transition that plays only when the element is added. */
  in?: Transition;
  /** The transition that plays only when the element is removed. */
  out?: Transition;
  /** The accessibility identifier for UI tests. On a container, it applies to the children too, unless `a11ychildren` is `contain`. */
  testid?: string;
  /** The label that VoiceOver reads for the element, in place of its own label. */
  a11ylabel?: string;
  /** The value that VoiceOver reads for the element, such as a rating. */
  a11yvalue?: string | number;
  /** A hint that VoiceOver reads after the label, describing what happens when the user activates the element. */
  a11yhint?: string;
  /** The names that Voice Control accepts for the element, in addition to its label. */
  a11yinputlabels?: Array<string>;
  /** Adds accessibility traits, such as `button`, `header`, or `selected`, to the element. */
  a11ytraits?: AccessibilityTrait | Array<AccessibilityTrait>;
  /** Removes accessibility traits from the element, using the same names as `a11ytraits`. */
  a11yremovetraits?: AccessibilityTrait | Array<AccessibilityTrait>;
  /** Marks the element as a heading: `true` for no specific level, or a level from `1` to `6`. */
  a11yheading?: true | 1 | 2 | 3 | 4 | 5 | 6;
  /** The VoiceOver order of the element. Elements with higher priorities are visited first. */
  a11ysortpriority?: number;
  /** How the children are grouped for VoiceOver: `combine` merges them into one element, `contain` groups them under the element, and `ignore` hides them behind the element's own label. */
  a11ychildren?: "combine" | "contain" | "ignore";
  /** Hides the element from assistive technologies. */
  a11yhidden?: boolean;
  /** Whether VoiceOver focus is on the element. Set it to `true` to move VoiceOver focus to the element, for example to the first result after a search. */
  a11yfocused?: boolean;
  /** The names of the custom VoiceOver rotors on this element. Each rotor lists the elements inside it whose `a11yrotor` has the same name. */
  a11yrotors?: string | Array<string>;
  /** The custom rotor, or rotors, that this element appears in. The rotor is declared with `a11yrotors` on a containing element. */
  a11yrotor?: string | Array<string>;
  /** Links this element with the other elements that have the same value, so VoiceOver users can move between them even when they sit apart on screen. */
  a11ylinkedgroup?: string;
  /** Keeps your state in sync with `a11yfocused`, in both directions. @bind a11yfocusedchange */
  "bind:a11yfocused"?: boolean;
  /** Runs when VoiceOver focus moves onto the element or off it, with whether the element has VoiceOver focus now. */
  ona11yfocusedchange?: DetailHandler<boolean>;
  /** The names of custom actions that VoiceOver lists in its Actions rotor. Each one calls `ona11yaction` with its name. */
  a11yactions?: Array<string>;
  /** Runs when the user picks one of the `a11yactions` from the VoiceOver rotor, with that action's name. */
  ona11yaction?: DetailHandler<string>;
  /** Runs when VoiceOver activates the element by default, such as with a double tap. */
  ona11yactivate?: DetailHandler;
  /** Runs when the VoiceOver escape gesture is used on the element. */
  ona11yescape?: DetailHandler;
  /** Runs when the VoiceOver magic tap gesture is used on the element. */
  ona11ymagictap?: DetailHandler;
  /** Runs when the VoiceOver increment or decrement gesture is used on the element, with `increment` or `decrement`. */
  ona11yadjust?: DetailHandler<"increment" | "decrement">;
  /** The number of grid columns the element spans inside a `grid`. */
  colspan?: number;
  /** The alignment of the element's whole column inside a `grid`. */
  columnalignment?: HorizontalAlignment;
  /** Where the element sits inside its grid cell, as a unit point such as `topLeading`. */
  cellanchor?: UnitPointName;
  /** The text that fills the search field when the user taps this suggestion inside an `sn-search`. */
  completion?: string;
  /** Identifies a list row for selection, as a string or a number. `onselectionchange` receives this tag. */
  tag?: string | number;
  /** The insets of a list row: a number, or `{ top, leading, bottom, trailing }`, with `horizontal` and `vertical` as shorthands. */
  rowinsets?: Insets;
  /** Shows or hides the separator below a list row: `visible`, `hidden`, or `automatic`, or a boolean. */
  rowseparator?: BarVisibility;
  /** The color of a list row's separator. */
  rowseparatortint?: Color;
  /** The background style of a list row. */
  rowbackground?: ShapeStyle;
  /** Keeps the user from deleting the row with a swipe or in edit mode. */
  deletedisabled?: boolean;
  /** Keeps the user from moving the row in edit mode. */
  movedisabled?: boolean;
  /** Keeps the user from selecting the row in a list that has a `selection`. The row still shows and takes taps. */
  selectiondisabled?: boolean;
  /** Runs with the element's `{ width, height }` in points when it first appears and whenever its size changes. */
  onresize?: DetailHandler<Size>;
  /** Called with the reserved regions that overlap the element, such as an iPhone Duo's fold or the Dynamic Island, when the element first appears and whenever they change. Frames are in the element's coordinates, and inactive regions come with `active: false`. Before iOS 27.1 the list is always empty. */
  onreservedregionschange?: DetailHandler<Array<ReservedRegion>>;
  /** Runs when the element is tapped, with the tap's `{ x, y }` position in the element's coordinates. A span inside a `p` also gets its `rect` and `rects` in window coordinates, so a popover or a highlight can sit next to it. */
  ontap?: DetailHandler<TapValue>;
  /** The number of taps that trigger `ontap`. Defaults to 1, so 2 means a double tap. */
  tapcount?: number;
  /** Runs when the user holds a finger down on the element for `longpressduration` milliseconds. */
  onlongpress?: DetailHandler;
  /** How long the user must hold a finger down, in milliseconds, before `onlongpress` runs. Defaults to 500. */
  longpressduration?: number;
  /** Runs as the user drags the element, with the drag's phase, position, and velocity. */
  ondrag?: DetailHandler<DragValue>;
  /** The distance in points the finger must move before a drag starts. Defaults to 10. */
  dragdistance?: number;
  /** How the element's gestures share a touch with gestures on elements inside it. `priority` is `normal`, so an element inside wins; `high`, so this element wins; or `simultaneous`, so both get the touch. Without a `priority`, taps and long presses are `normal`, while drags, pinches, and rotations are `simultaneous`. With `sequence: ["longpress", "drag"]`, `ondrag` starts only after `onlongpress`, so the user holds the element to pick it up and then drags it. On one element, a long press always wins over a tap. */
  gesture?: {
    priority?: "normal" | "high" | "simultaneous";
    sequence?: ["longpress", "drag"];
  };
  /** Lets the user touch and hold the element, then drag it onto an element with `ondrop`, which receives this value. Any JSON value works, such as a string, a number, or an object. A string also drops into other apps as text. `false` turns dragging off. To show something other than the element under the finger, add a `dragpreview` child. */
  draggable?: JSONValue;
  /** Runs when the user drops values on the element: the `draggable` values of elements in this app, or text and links from other apps as strings. */
  ondrop?: DetailHandler<DropValue>;
  /** Runs with `true` when a drag that the element can take moves over it, and with `false` when the drag leaves or drops, so the element can highlight itself. */
  ondroptargetchange?: DetailHandler<boolean>;
  /** Lets the element take focus from a hardware keyboard, so `onkeypress`, `focused`, `onfocus`, and `onblur` work on it. Fields can always take focus. */
  focusable?: boolean;
  /** Whether the field, or an element with `focusable`, has keyboard focus. */
  focused?: boolean;
  /** Keeps your state in sync with `focused`, in both directions. @bind focus=true blur=false */
  "bind:focused"?: boolean;
  /** Runs when the field, or an element with `focusable`, gains keyboard focus. */
  onfocus?: DetailHandler;
  /** Runs when the field, or an element with `focusable`, loses keyboard focus. */
  onblur?: DetailHandler;
  /** The `focusid` of the field inside this element that has keyboard focus, or `null` when none does. Set it to move focus to that field, or to `null` to dismiss the keyboard. */
  focus?: string | number | null;
  /** Keeps your state in sync with `focus`, in both directions. @bind focuschange */
  "bind:focus"?: string | number | null;
  /** Runs with the `focusid` of the field inside this element that just took keyboard focus, or with `null` when focus leaves them all. */
  onfocuschange?: DetailHandler<string | number | null>;
  /** The value that the `focus` of the element around this one takes while this field, or an element with `focusable`, has keyboard focus. */
  focusid?: string | number;
  /** Runs when the user presses a key on a hardware keyboard while this element or an element inside it has focus. It runs again while the key repeats. */
  onkeypress?: DetailHandler<KeyPressValue>;
  /** The keys that `onkeypress` handles, such as `["left", "right"]` or `["a"]`. These keys stop at this element, so nothing around it sees them. Without `keys`, `onkeypress` sees every key and still passes each one on. */
  keys?: Array<KeyName>;
  /** Runs when the user presses Return in a text field inside the element, like `onsubmit` on the field itself. */
  onsubmit?: DetailHandler;
  /** Stops Return in the text fields inside this element from running `onsubmit` on elements around it. The fields' own `onsubmit`, and this element's, still run. */
  submitscope?: boolean;
  /** Runs as the pointer moves over the element: `enter` when it arrives, `move` as it moves, and `exit` when it leaves. `location` is the pointer's `{ x, y }` in points, and it's missing on `exit`. A span inside a `p` also gets its `rect` and `rects` in window coordinates. */
  onhover?: DetailHandler<HoverValue>;
  /** The system effect that plays while the pointer is over the element on iPad, or while the user looks at it on Apple Vision Pro: `highlight`, `lift`, or `automatic`. `false` turns off the effect that buttons and other controls show by default. It does nothing on a Mac. */
  hovereffect?: "automatic" | "highlight" | "lift" | boolean;
  /** The role of the toolbar in the screen that contains this element: `automatic`, `navigationStack`, `browser`, or `editor`. On iPad, `browser` and `editor` move the title to the leading edge. */
  toolbarrole?: "automatic" | "navigationStack" | "browser" | "editor";
  /** A TipKit tip shown in a popover that points at the element, like SwiftUI's `popoverTip`. */
  popovertip?: Tip | null;
  /** Runs when the user taps one of the tip's `actions`, with that action's `id`. */
  ontipaction?: DetailHandler<string>;
  /** Identifies the element as an item of an `sn-toolbar` with a `customizationid`, so the user's customization stays with it. */
  id?: string | number;
  /** Starts a namespace for the `matchedid` elements inside this element. Elements with the same `matchedid` animate from one position to the other when one replaces the other. */
  namespace?: boolean;
  /** Matches this element with the element that has the same `matchedid` in the same namespace, so the two animate between their positions when one replaces the other. */
  matchedid?: string;
  /** Marks this element as the source of a zoom transition, like SwiftUI's `matchedTransitionSource`. An `sn-screen`, `sheet`, or `fullscreencover` with `navigationtransition={{ zoom }}` set to the same ID zooms out of this element when it appears, and back into it when it goes away. The zoom rounds its corners to match the element's `radius`. Give each source on screen its own ID. */
  matchedtransitionsource?: string | number;
  /** Runs when the element scrolls into or out of view in its `scrollview` or `sn-list`, with `visible`. */
  onscrollvisibility?: DetailHandler<{ visible: boolean }>;
  /** The share of the element that must be on screen to count as visible, from 0 to 1. Defaults to 0, which counts any part of the element. */
  visibilitythreshold?: number;
  /** Runs during a pinch gesture, with the pinch's phase, magnification, and velocity. */
  onmagnify?: DetailHandler<MagnifyValue>;
  /** Runs during a two-finger rotation, with the rotation's phase, angle, and velocity. */
  onrotate?: DetailHandler<RotateValue>;
  /** Runs when SwiftUI shows the element, such as when a list row scrolls into view. */
  onappear?: DetailHandler;
  /** Runs when SwiftUI hides the element. */
  ondisappear?: DetailHandler;
  /** Runs when the element's `transition` or `in` finishes playing after it's added. It runs right away when the transition doesn't animate. */
  onintroend?: DetailHandler;
  /** Runs when the element's `transition` or `out` finishes playing after it's removed, so you can wait for it to leave the screen. It runs right away when the transition doesn't animate. */
  onoutroend?: DetailHandler;
  /** Runs when the element appears, like SwiftUI's `.task`. The `AbortSignal` it receives aborts when the element disappears or when `taskid` changes. */
  ontask?: DetailHandler<AbortSignal, unknown>;
  /** Runs `ontask` again whenever this value changes. The previous run is canceled first. */
  taskid?: string | number | boolean | null;
  /** The locale of the element and everything inside it, such as `ar` or `en-US`. SwiftUI uses it to format dates and numbers, and text inside the element is shaped for that language, so that Turkish `f` and dotted `i` stay apart. Without `lang`, text is shaped for the app's preferred localization, as SwiftUI shapes a string literal. An empty `lang=""` shapes text without a language, as SwiftUI shapes `Text(verbatim:)` and text from a `String` variable, so the font can join `f` and `i` into a ligature. */
  lang?: string;
  /** The layout direction of the element and everything inside it: `ltr` or `rtl`. */
  dir?: "ltr" | "rtl";
  /** The haptic feedback to play each time `feedbacktrigger` changes: a name such as `success` or `impact`, or an object describing an impact. @platform ios */
  sensoryfeedback?: SensoryFeedback;
  /** The value to watch for `sensoryfeedback`. Feedback plays each time it changes. @platform ios */
  feedbacktrigger?: unknown;
  /** Forces `light` or `dark` mode on the element and everything inside it. */
  colorscheme?: "light" | "dark";
  /** Draws the text and images inside the element as gray placeholder shapes, like SwiftUI's `redacted(reason:)`, for a loading skeleton. A bare attribute or `placeholder` hides everything except elements with `unredacted` or `privacysensitive`. `privacy` hides only `privacysensitive` elements. Pass a list to combine reasons, or `false` to turn it off. */
  redacted?: boolean | RedactionReason | Array<RedactionReason>;
  /** Shows the element normally inside a `redacted` element. */
  unredacted?: boolean;
  /** Hides the built-in labels of the toggles, pickers, sliders, steppers, and date pickers inside the element, like SwiftUI's `labelsHidden`, so you can put your own label next to the control. VoiceOver still reads the hidden label. Set it to `false` on an element inside to show the labels there again. */
  labelshidden?: boolean;
  /** Marks the element as private, like SwiftUI's `privacySensitive`. Only `redacted="privacy"` hides it, and a `placeholder` redaction leaves it visible. */
  privacysensitive?: boolean;
  /** Asks the window, sheet, or popover that contains the element to use `light` or `dark` mode. */
  preferredcolorscheme?: "light" | "dark";
  /** Pins the Dynamic Type size, such as `xLarge`, or keeps it within `{ min, max }`. @platform ios */
  dynamictypesize?:
    | DynamicTypeSize
    | {
        /** The smallest Dynamic Type size. */
        min?: DynamicTypeSize;
        /** The largest Dynamic Type size. */
        max?: DynamicTypeSize;
      };
  /** Draws Liquid Glass behind the element on iOS 26 and later, in a capsule unless a `shape` is set. Earlier versions draw the element without glass. @platform ios */
  glasseffect?:
    | boolean
    | "regular"
    | "clear"
    | "identity"
    | {
        /** The glass style: `regular`, `clear`, or `identity`. */
        variant?: "regular" | "clear" | "identity";
        /** The tint of the glass. */
        tint?: Color;
        /** Whether the glass responds to touches. */
        interactive?: boolean;
        /** The shape of the glass, using the same values as `clipshape`. */
        shape?: ClipShape;
      };
  /** Identifies a glass shape inside an `ios:glass-effect`, so one shape can morph into another as elements appear and disappear. @platform ios */
  glassid?: string | number;
  /** Groups elements inside an `ios:glass-effect` so that they share one glass shape. @platform ios */
  glassunion?: string | number;
  /** Whether scrolling hides the keyboard: `automatic`, `immediately`, `interactively`, or `never`. @platform ios */
  scrolldismisseskeyboard?:
    | "automatic"
    | "immediately"
    | "interactively"
    | "never";
};

/** The element a DOM event runs on, as the event's `target` and `currentTarget`, which has the properties of the DOM element that Svelte Native keeps. */
export type EventElement = {
  /** The element's name in capital letters, such as `INPUT`. */
  readonly tagName: string;
  /** The element's name, such as `input`. */
  readonly localName: string;
  /** The element's `id`, which is an empty string when the element has none. */
  readonly id: string;
  /** The element around this one, which is `null` when this one is at the top. */
  readonly parentElement: EventElement | null;
  /** Returns the attribute's value as a string, or `null` when the element has no attribute with that name. */
  getAttribute(name: string): string | null;
  /** Returns whether the element has the attribute. */
  hasAttribute(name: string): boolean;
  /** Returns whether `other` is this element or an element inside it. */
  contains(other: EventElement | null): boolean;
  /** Adds a listener for events of this type on the element. */
  addEventListener(
    type: string,
    listener: (event: Event) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  /** Removes a listener that `addEventListener` added. */
  removeEventListener(
    type: string,
    listener: (event: Event) => void,
    options?: boolean | EventListenerOptions,
  ): void;
  /** Sends the event to the listeners on the element and on the elements around it, then returns `false` when a listener called `preventDefault()`. */
  dispatchEvent(event: Event): boolean;
  /** Sends a click to the element as if the user tapped it: a link follows its `href`, a checkbox toggles, a radio checks itself and unchecks the rest of its group, and a submit or reset button submits or resets its form, with `input` and `change` firing after a checkbox or radio changes. A click listener that calls `preventDefault()` cancels all of these, and a disabled control ignores the click. */
  click(): void;
};
/** A form control as an event's `currentTarget`. */
export type ControlElement = EventElement & {
  /** The control's `name`. */
  readonly name: string;
  /** The control's `type`, such as `text` or `checkbox`. */
  readonly type: string;
  /** Whether the control is turned off. */
  readonly disabled: boolean;
  /** Whether the control needs a value. */
  readonly required: boolean;
  /** The `form` the control is in, which is `null` when there is none. */
  readonly form: FormElement | null;
  /** Which of its constraints the control's value fails. */
  readonly validity: ValidityState;
  /** The message of the last `oninvalid`, which is an empty string if there is none. */
  readonly validationMessage: string;
  /** Always `null`, because no control picks files, which is why you should use `fileimporter` or `photospicker`. */
  readonly files: null;
  /** Returns whether the control's value passes its constraints. */
  checkValidity(): boolean;
};
/** A text field or `textarea` as an event's `currentTarget`. */
export type TextControlElement = ControlElement & {
  /** The text in the field. */
  readonly value: string;
  /** The position where the selection starts, which is `null` for a password field. */
  readonly selectionStart: number | null;
  /** The position where the selection ends, which is `null` for a password field. */
  readonly selectionEnd: number | null;
};
/** A number field or slider as an event's `currentTarget`. */
export type NumberControlElement = ControlElement & {
  /** The number as text, which is an empty string if there is none. */
  readonly value: string;
  /** The number, which is `NaN` when the field is empty. */
  readonly valueAsNumber: number;
};
/** A checkbox or radio button as an event's `currentTarget`. */
export type CheckControlElement = ControlElement & {
  /** The control's `value`, which defaults to `on`. */
  readonly value: string;
  /** Whether the control is checked. */
  readonly checked: boolean;
};
/** A date, time, or color picker as an event's `currentTarget`. */
export type ValueControlElement<Value> = ControlElement & {
  /** The picked value. */
  readonly value: Value;
};
/** A `select` as an event's `currentTarget`. */
export type SelectElement = ControlElement & {
  /** The `value` of the selected option, or of the first one when `multiple` is set, or an empty string. */
  readonly value: string | number;
  /** The selected options in order. */
  readonly selectedOptions: ReadonlyArray<{ readonly value: string | number }>;
};
/** A `button` as an event's `currentTarget`. */
export type ButtonElement = ControlElement & {
  /** The button's `value`. */
  readonly value: string;
};
/** A `form` as an event's `currentTarget`. */
export type FormElement = EventElement & {
  /** `namedItem` finds one of the controls inside the form by its `name` or `id`. */
  readonly elements: ReadonlyArray<
    ControlElement & {
      readonly value: string | number;
      readonly checked: boolean;
    }
  > & {
    namedItem(
      name: string,
    ):
      | (ControlElement & {
          readonly value: string | number;
          readonly checked: boolean;
        })
      | (ReadonlyArray<ControlElement> & { readonly value: string })
      | null;
  };
} & HTMLFormElement;
/** A `details` as an event's `currentTarget`. */
export type DetailsElement = EventElement & {
  /** Whether the details are expanded. */
  readonly open: boolean;
};
/** An `iframe` as an event's `currentTarget`. */
export type FrameElement = EventElement & {
  /** The `src` attribute. */
  readonly src: string;
  /** The `title` and `URL` of the page that loaded last, which is `null` before one loads. */
  readonly contentDocument: {
    readonly title: string;
    readonly URL: string;
  } | null;
};
/** An `img` as an event's `currentTarget`. */
export type ImageElement = EventElement & {
  /** The `src` attribute. */
  readonly src: string;
  /** The `alt` attribute. */
  readonly alt: string;
};
/** An `a` as an event's `currentTarget`. */
export type LinkElement = EventElement & {
  /** The `href` attribute. */
  readonly href: string;
};
/** A handler on an HTML element, which receives a DOM event whose `currentTarget` is the element the handler is on and whose `target` is the element where the event started. Click, input, change, submit, reset, focusin, and focusout events bubble to the elements around it. */
export type EventHandler<E extends Event = Event, Target = EventElement> = (
  event: E & { readonly currentTarget: Target; readonly target: EventElement },
) => void;
/** A handler for a native event receives a `CustomEvent` whose `detail` holds the event's value, such as the new selection, and whose `currentTarget` is the element the handler is on (events such as `ontap` or a `sn-` element's `onchange` don't bubble). */
export type DetailHandler<Detail = null, Result = void> = (
  event: CustomEvent<Detail> & {
    readonly currentTarget: EventElement;
    readonly target: EventElement;
  },
) => Result;
/** The modifiers on an HTML element, whose keyboard, focus, and submit handlers receive DOM events. */
type HTMLModifiers = Omit<
  Modifiers,
  "onfocus" | "onblur" | "onkeypress" | "onsubmit"
> & {
  /** Runs when the element gains keyboard focus. */
  onfocus?: EventHandler<FocusEvent>;
  /** Runs when the element loses keyboard focus. */
  onblur?: EventHandler<FocusEvent>;
  /** Runs when the element or an element inside it gains keyboard focus. */
  onfocusin?: EventHandler<FocusEvent>;
  /** Runs when the element or an element inside it loses keyboard focus. */
  onfocusout?: EventHandler<FocusEvent>;
  /** Runs when the user presses a key on a hardware keyboard while this element or an element inside it has focus, and again while the key repeats, with `key` as the DOM key name, such as `ArrowLeft` or `Enter`, where `repeat` is `true` while it repeats. */
  onkeypress?: EventHandler<KeyboardEvent>;
  /** Runs when the user presses Return in a text field inside the element, like `onsubmit` on the field itself. */
  onsubmit?: EventHandler<SubmitEvent>;
};

/** The attributes that every element accepts. */
export type ElementModifiers = Modifiers;

/**
The type of a native component element. `Attributes` lists its attributes, and each key of `Events` becomes an `on` handler that receives a `CustomEvent` whose `detail` holds that event's payload. An attribute also takes `bind:` if it has a matching event, its name followed by `change`, such as `selection` with `selectionchange`. A built-in modifier with the same name as one of them is replaced by the component's own.
*/
export type NativeElement<
  Attributes extends Record<string, unknown> = Record<never, never>,
  Events extends Record<string, unknown> = Record<never, never>,
> = Omit<Modifiers, keyof Attributes | `on${keyof Events & string}`> &
  Attributes & {
    [Event in keyof Events & string as `on${Event}`]?: DetailHandler<
      Events[Event]
    >;
  } & {
    [
      Name in keyof Attributes & string as `${Name}change` extends keyof Events
        ? `bind:${Name}`
        : never
    ]?: Attributes[Name];
  };

/** The native elements, by name. Augment it to add your own, which `NativeElement` types. */
export interface NativeElements {
  /** A `NavigationStack`: the root of a navigation hierarchy, where each `sn-screen` after the first is pushed on top of the stack. */
  "sn-stack": Modifiers & {
    /** Runs when the user pops a screen, with the number of pushed screens that are left, so you can trim your state to match. */
    onpop?: DetailHandler<number>;
    /** The values of the pushed screens, one for each `sn-screen` after the first. Render an `sn-screen` for each value. An `sn-link` with a `value` adds to the path, and going back removes values from the end. */
    path?: Array<string | number>;
    /** Runs when an `sn-link` pushes a screen or the user goes back, with the new path. */
    onpathchange?: DetailHandler<Array<string | number>>;
    /** Keeps your state in sync with `path`, in both directions. @bind pathchange */
    "bind:path"?: Array<string | number>;
    /** The width of the stack when it's a column of an `sn-split`, in points, or `{ min, ideal, max }`. */
    columnwidth?: ColumnWidth;
    /** The `containerbackground` for every screen in the stack. An `sn-screen` with its own `containerbackground` uses that instead. */
    containerbackground?: ShapeStyle;
  };
  /** A `TextField` or `SecureField` is a form control for one line of text. Its `type` picks the keyboard, the autofill, and whether the text is hidden. */
  input:
    | (FormControl &
        TextValue &
        TextSelectable &
        TextField & {
          /** The kind of text: `text`, `email`, `search`, `tel`, or `url`. */
          type?: "text" | "email" | "search" | "tel" | "url";
        })
    | (FormControl &
        TextValue &
        TextField & {
          /** Hides what the user types, and a password field doesn't report its selection, because the system's secure field doesn't expose one. */
          type: "password";
        })
    | (FormControl & {
        /** A number field, with a stepper beside it. */
        type: "number";
        /** The number in the field, which is `null` when the field is empty. */
        value?: number | string | null;
        /** Keeps your state in sync with `value`, in both directions. @bind input */
        "bind:value"?: number | null;
        /** The text shown in the field while it's empty. */
        placeholder?: string;
        /** Lets the user read and copy the number but not change it, and as on the web, a read-only control skips validation. */
        readonly?: boolean;
        /** Shows a button with this label above the keyboard while the field has focus, such as `Done`, where tapping it hides the keyboard, which matters for number keyboards that have no Return key. @platform ios */
        donelabel?: string;
        /** The lowest number that passes validation, which is also the stepper's lower limit. */
        min?: number;
        /** The highest number that passes validation, which is also the stepper's upper limit. */
        max?: number;
        /** The amount that each stepper press adds or subtracts, which defaults to 1. Set it to `any` to allow any number. */
        step?: number | "any";
        /** How the number is shown and parsed, with the `Intl.NumberFormatOptions` names: `style` as `decimal`, `percent`, or `currency`, with `currency` such as `USD`, and the fraction digit bounds. Text that doesn't parse under it makes the field invalid at submit. */
        format?: NumberFormat;
        /** Runs on each change, with `currentTarget.valueAsNumber` as the number, or `NaN` when the field is empty or doesn't hold one. */
        oninput?: EventHandler<InputEvent, NumberControlElement>;
        /** Runs when the user presses Return or leaves the field. */
        onchange?: EventHandler<Event, NumberControlElement>;
      })
    | (FormControl & {
        /** A slider that lets the user pick a number between `min` and `max`. */
        type: "range";
        /** The current value of the slider. */
        value?: number;
        /** Keeps your state in sync with `value`, in both directions. @bind input */
        "bind:value"?: number;
        /** The lowest value, which defaults to 0. */
        min?: number;
        /** The highest value, which defaults to 100. */
        max?: number;
        /** Snaps the value to multiples of this number, which defaults to 1. */
        step?: number;
        /** Runs while the user drags the slider, with the new value in `currentTarget.valueAsNumber`. */
        oninput?: EventHandler<Event, NumberControlElement>;
        /** Runs when the user lets go of the slider, with the final value in `currentTarget.valueAsNumber`. */
        onchange?: EventHandler<Event, NumberControlElement>;
      })
    | (FormControl & {
        /** A `Toggle` that the user turns on or off. */
        type: "checkbox";
        /** Whether the box is checked. */
        checked?: boolean;
        /** Keeps your state in sync with `checked`, in both directions. @bind change */
        "bind:checked"?: boolean;
        /** The value that the `form`'s `onsubmit` data gets when the box is checked, which defaults to `on`. */
        value?: string;
        /** Draws the box as a switch, which forms already do by default, so this matters only where the default is a checkbox. @platform ios */
        switch?: boolean;
        /** Runs when the user checks or unchecks the box, with the new value in `currentTarget.checked`. */
        oninput?: EventHandler<Event, CheckControlElement>;
        /** Runs when the user checks or unchecks the box, with the new value in `currentTarget.checked`. */
        onchange?: EventHandler<Event, CheckControlElement>;
      })
    | (FormControl & {
        /** One choice in a group of radio buttons: every button in the group takes the same `name`, with `checked` set on the one that's picked. */
        type: "radio";
        /** Whether this button is picked, which your state decides, so set it on every button in the group. */
        checked?: boolean;
        /** Keeps your state in sync with `checked`, in both directions. @bind change */
        "bind:checked"?: boolean;
        /** The value that the `form`'s `onsubmit` data gets when this button is picked. */
        value?: string;
        /** Runs when the user picks this button, with its new value in `currentTarget.checked`. */
        oninput?: EventHandler<Event, CheckControlElement>;
        /** Runs when the user picks this button, with its new value in `currentTarget.checked`. */
        onchange?: EventHandler<Event, CheckControlElement>;
      })
    | (FormControl & {
        /** A date, time, or month picker, which uses the value format of its `type`: `date` as `YYYY-MM-DD`, `time` as `HH:mm`, `datetime-local` as `YYYY-MM-DDTHH:mm`, `month` as `YYYY-MM`, or `week` as `YYYY-Www`. */
        type: "date" | "time" | "datetime-local" | "month" | "week";
        /** The picked value, in the format of `type`. */
        value?: string;
        /** Keeps your state in sync with `value`, in both directions. @bind input */
        "bind:value"?: string;
        /** The earliest value the user can pick, in the format of `type`. */
        min?: string;
        /** The latest value the user can pick, in the format of `type`. */
        max?: string;
        /** Shows the value as text that the user can read but not change, and as on the web, a read-only control skips validation. */
        readonly?: boolean;
        /** The look of the picker: `automatic`, `compact`, `graphical`, or `wheel`. */
        variant?: "automatic" | "compact" | "graphical" | "wheel";
        /** Runs on each change, with the new value in `currentTarget.value`. */
        oninput?: EventHandler<Event, ValueControlElement<string>>;
        /** Runs when the user picks a value, with the new value in `currentTarget.value`. */
        onchange?: EventHandler<Event, ValueControlElement<string>>;
      })
    | (FormControl & {
        /** A `ColorPicker` that lets the user pick a color, as a hex string. */
        type: "color";
        /** The picked color, as `#rrggbb`. */
        value?: `#${string}`;
        /** Keeps your state in sync with `value`, in both directions. @bind input */
        "bind:value"?: `#${string}`;
        /** Runs on each change, with the hex color in `currentTarget.value`. */
        oninput?: EventHandler<Event, ValueControlElement<`#${string}`>>;
        /** Runs when the user picks a color, with the hex color in `currentTarget.value`. */
        onchange?: EventHandler<Event, ValueControlElement<`#${string}`>>;
      });
  /** A `Picker` that lets the user choose one `option`, or several when `multiple` is set, which you can wrap in a `label` to give the row a title. */
  select:
    | (FormControl & {
        /** Leave it out, or set it to `false`, to let the user choose one option. */
        multiple?: false;
        /** The `value` of the selected `option`. */
        value?: string | number;
        /** Keeps your state in sync with `value`, in both directions. @bind change */
        "bind:value"?: string | number;
        /** The look of the picker: `automatic`, `menu`, `segmented`, `wheel`, `inline`, or `navigation`. `navigation` opens the options on their own screen, so the picker needs to be inside an `sn-stack`. */
        variant?:
          | "automatic"
          | "menu"
          | "segmented"
          | "wheel"
          | "inline"
          | "navigation";
        /** Runs on each change, with the new `value` in `currentTarget.value`. */
        oninput?: EventHandler<Event, SelectElement>;
        /** Runs when the user picks an option, with the new `value` in `currentTarget.value`. */
        onchange?: EventHandler<Event, SelectElement>;
      })
    | (FormControl & {
        /** Set it to `true` to let the user choose several options. */
        multiple: true;
        /** The `value`s of the selected `option`s, in the order of the options. */
        value?: Array<string | number>;
        /** Keeps your state in sync with `value`, in both directions. @bind change */
        "bind:value"?: Array<string | number>;
        /** The look of the picker: `inline`, `menu`, or `navigation`. */
        variant?: "inline" | "menu" | "navigation";
        /** Runs on each change, with the selected options in `currentTarget.selectedOptions`. */
        oninput?: EventHandler<Event, SelectElement>;
        /** Runs when the selection changes, with the selected options in `currentTarget.selectedOptions`. */
        onchange?: EventHandler<Event, SelectElement>;
      });
  /** One choice of a `select`, with its text as the title and its `value` as what the picker's `onchange` receives. */
  option: HTMLModifiers & {
    /** The value that the `select` gets when this option is picked, which defaults to the text of the option. */
    value?: string | number;
    /** The title of the option, when it's not its text. */
    label?: string;
    /** Selects the option when the `select` has no `value`, as on the web. */
    selected?: boolean;
    /** Stops the user from picking the option. */
    disabled?: boolean;
    /** The SF Symbol shown beside the option's title. @platform ios */
    symbol?: string;
  };
  /** A group of `option`s in a `select`, under a heading. */
  optgroup: HTMLModifiers & {
    /** The heading of the group. */
    label?: string;
    /** Stops the user from picking any option in the group. */
    disabled?: boolean;
  };
  /** A `DisclosureGroup` that shows its content when the user expands it, with its `summary` child as the title. */
  details: HTMLModifiers & {
    /** Whether the details are expanded. */
    open?: boolean;
    /** Keeps your state in sync with `open`, in both directions. @bind toggle */
    "bind:open"?: boolean;
    /** Runs when the user expands or collapses the details, with the new value in `currentTarget.open`. */
    ontoggle?: EventHandler<ToggleEvent, DetailsElement>;
  };
  /** The title of a `details`, which is its text and can hold styled text. */
  summary: HTMLModifiers;
  /** A `Form`: a screen with the grouped look of the Settings app that a `button` with `type="submit"` submits once its constraints pass. */
  form: Omit<HTMLModifiers, "onsubmit"> & {
    /** Skips the constraint checks when the form submits. */
    novalidate?: boolean;
    /** Runs when the form submits, once its controls pass their constraints, and you can use `currentTarget.elements` to list the controls inside it and `elements.namedItem(name)` to find one by its `name`. */
    onsubmit?: EventHandler<SubmitEvent, FormElement>;
    /** Because the form doesn't restore values on its own, reset your state in the handler that runs when a `button` with `type="reset"` resets the form. */
    onreset?: EventHandler<Event, FormElement>;
    /** Runs when a control inside the form runs `oninput`, after the control's own handler. */
    oninput?: EventHandler<Event, FormElement>;
    /** Runs when a control inside the form runs `onchange`, after the control's own handler. */
    onchange?: EventHandler<Event, FormElement>;
  };
  /** A group of controls under a `legend`, which draws a `Section` inside a `form`, and a `GroupBox` elsewhere. */
  fieldset: HTMLModifiers & {
    /** Turns off every control in the group, so the user can't change them. */
    disabled?: boolean;
    /** The name of the group. */
    name?: string;
  };
  /** The title of a `fieldset`, whose content is its children. */
  legend: HTMLModifiers;
  /** A label is the text of a control, or a row that holds one, and tapping the text activates the control with the `for` id, or the first control inside the label. Inside `sn-menu` and `sn-control-group`, a label draws a custom row, with its text on the leading side and its control on the trailing side. */
  label: HTMLModifiers & {
    /** The `id` of the control that the label is for. */
    for?: string;
  };
  /** The result of a calculation or an action, shown as text, which is most often the trailing side of a `label` row. */
  output: HTMLModifiers & {
    /** The name of the output. */
    name?: string;
  };
  /** A `WKWebView` that shows the web page at `src`, or the HTML in `srcdoc`. It needs iOS 26 or later, and on earlier versions it stays empty and runs `onerror`. */
  iframe: HTMLModifiers & {
    /** The URL of the page, such as `https://example.com`, which must be a full `http` or `https` URL. Each time it changes, a new page loads. */
    src?: string;
    /** HTML to show instead of a page from `src`, which loads again each time it changes, with `srcdoc` winning when both are set, as on the web. */
    srcdoc?: string;
    /** When to load the page: `eager` (loads it right away) or `lazy` (waits until it's near the screen). */
    loading?: "eager" | "lazy";
    /** `hidden` or `false` removes the page's default background, so the element's own background shows through wherever the page is transparent, and the attribute also takes `automatic` and `visible`. */
    contentbackground?: BarVisibility;
    /** Runs when the page finishes loading, with its URL and title in `currentTarget.contentDocument`. */
    onload?: EventHandler<Event, FrameElement>;
    /** Runs with the error `message` when the page can't load, and it also runs when neither `src` nor `srcdoc` is set, when `src` isn't a full `http` or `https` URL, and on versions before iOS 26. */
    onerror?: EventHandler<ErrorEvent, FrameElement>;
  };
  /** A `Text` that shows a date, formatted for the user's locale and time zone. Inside an `sn-timeline`, it shows the time of each tick unless `datetime` is set. */
  time: HTMLModifiers & {
    /** The moment to show, as a `Date` or an ISO 8601 string. Without it, the element shows the timeline's tick, or the time it was drawn outside an `sn-timeline`. */
    datetime?: Date | string;
    /** Shows the date in one of SwiftUI's styles: `time`, `date`, `relative` (such as 2 minutes ago), `offset` (such as +2 minutes), or `timer` (a running count, such as 2:05), of which only the `relative`, `offset`, and `timer` styles keep updating. */
    style?: "time" | "date" | "relative" | "offset" | "timer";
    /** How the date part is written: `numeric`, `abbreviated`, `long`, `complete`, or `omitted`, defaulting to `numeric`. */
    date?: "numeric" | "abbreviated" | "long" | "complete" | "omitted";
    /** How the time part is written: `shortened`, `standard`, `complete`, or `omitted`, defaulting to `shortened`. */
    time?: "shortened" | "standard" | "complete" | "omitted";
    /** Uses digits of equal width, so the text doesn't shift as the time changes. */
    monospaceddigit?: boolean;
  };
  /** A link that adds its `value` to the `path` of the `sn-stack` around it. Outside a stack, it only runs `onclick`. For routes and web addresses, use `a`. */
  "sn-link": Modifiers & {
    /** The value to add to the `path` of the `sn-stack` around the link when the user taps it. */
    value?: string | number;
    /** Runs when the user taps the link. */
    onclick?: DetailHandler;
  };
  /** A `NavigationSplitView`: a sidebar, content, and detail layout that collapses into a stack on iPhone. */
  "sn-split": Modifiers & {
    /** The visibility of the columns: `automatic`, `all`, `doubleColumn`, or `detailOnly`. */
    visibility?: SplitVisibility;
    /** Runs when SwiftUI or the user changes the column visibility, with the new value. */
    onvisibilitychange?: DetailHandler<SplitVisibility>;
    /** Keeps your state in sync with `visibility`, in both directions. @bind visibilitychange */
    "bind:visibility"?: SplitVisibility;
    /** The column that shows on iPhone, where the columns collapse into a stack: `sidebar`, `content`, or `detail`. @platform ios */
    compactcolumn?: SplitColumn;
    /** Runs when the user goes back to another column on iPhone, with the column they went back to. */
    oncompactcolumnchange?: DetailHandler<SplitColumn>;
    /** Keeps your state in sync with `compactcolumn`, in both directions. @bind compactcolumnchange */
    "bind:compactcolumn"?: SplitColumn;
    /** The split view style: `automatic`, `balanced`, or `prominentDetail`. */
    variant?: "automatic" | "balanced" | "prominentDetail";
  };
  /** A screen in a navigation stack, a tab, or a split view column, with options for its title and bars. */
  "sn-screen": Modifiers & {
    /** The width of the screen when it's a column of an `sn-split`, in points, or `{ min, ideal, max }`. */
    columnwidth?: ColumnWidth;
    /** The title in the navigation bar. */
    title?: string;
    /** A line under the title, shown on iOS 26 and later. */
    subtitle?: string;
    /** How the title is displayed: `automatic`, `inline`, or `large`. */
    titledisplaymode?: "automatic" | "inline" | "large";
    /** Hides the back button. */
    backbuttonhidden?: boolean;
    /** Shows, hides, or automates the navigation bar: `visible`, `hidden`, or `automatic`. */
    navbarvisibility?: BarVisibility;
    /** Shows, hides, or automates the tab bar: `visible`, `hidden`, or `automatic`. */
    tabbarvisibility?: BarVisibility;
    /** Fills the navigation bar with a color or a material. */
    navbarbackground?: ShapeStyle;
    /** Fills the navigation container behind the screen's content, including under the bars, with a color, a gradient, or a material, like SwiftUI's `containerBackground(_:for: .navigation)`. An `sn-list` or `form` draws its own background over it unless you set `scrollcontentbackground="hidden"` on it. iOS only. */
    containerbackground?: ShapeStyle;
    /** How the screen or presentation appears. `{ zoom: id }` zooms it out of the element whose `matchedtransitionsource` is that ID, and back into that element when it goes away. iOS only. Other platforms use the standard transition. */
    navigationtransition?: NavigationTransition;
  };
  /** A `.sheet` presented from the nearest screen, tab, or presentation for as long as it's rendered. */
  sheet: Modifiers &
    PresentationOptions & {
      /** How big the sheet is on iPad and Mac: `page` for roughly the size of a page, `form` for a smaller size that fits a form, `fitted` for the size of its content, or `automatic`. On iPhone, a sheet always fills the width of the screen. */
      sizing?: "automatic" | "page" | "form" | "fitted";
      /** How the screen or presentation appears. `{ zoom: id }` zooms it out of the element whose `matchedtransitionsource` is that ID, and back into that element when it goes away. iOS only. Other platforms use the standard transition. */
      navigationtransition?: NavigationTransition;
    };
  /** A `.fullScreenCover` presented for as long as it's rendered. */
  fullscreencover: Modifiers & {
    /** The background behind the content: a color, material, or gradient, `clear` for none, or `{ glass }` for a Liquid Glass background. @platform ios */
    presentationbackground?: PresentationOptions["presentationbackground"];
    /** Whether the user can dismiss the cover. */
    dismissible?: boolean;
    /** How the screen or presentation appears. `{ zoom: id }` zooms it out of the element whose `matchedtransitionsource` is that ID, and back into that element when it goes away. iOS only. Other platforms use the standard transition. */
    navigationtransition?: NavigationTransition;
    /** Runs with `false` when the cover is dismissed, so you can update your state. */
    onpresentedchange?: DetailHandler<boolean>;
    /** Presents the element while the bound value is true, and sets the value to false when the user dismisses it. @bind presentedchange */
    "bind:presented"?: boolean;
  };
  /** A `.popover` anchored to the element it's inside, such as a `button`. */
  popover: Modifiers &
    PresentationOptions & {
      /** The edge of the anchor that the arrow points from: `top`, `bottom`, `leading`, or `trailing`. */
      arrowedge?: Edge;
      /** How the popover adapts on iPhone, where it opens as a sheet by default: `automatic`, `none`, `popover`, `sheet`, or `fullScreenCover`. @platform ios */
      adaptation?:
        | "automatic"
        | "none"
        | "popover"
        | "sheet"
        | "fullScreenCover";
    };
  /** An `.inspector` shown as a column beside the content on iPad and as a sheet on iPhone, for as long as it's rendered. */
  "sn-inspector": Modifiers &
    PresentationOptions & {
      /** The width of the inspector column on iPad, in points, or `{ min, ideal, max }`. */
      columnwidth?: ColumnWidth;
    };
  /** An `.alert` presented for as long as it's rendered, with `p` children as its message, `input` children with a text `type` as fields to type in, and `button` children as its actions. */
  alert: {
    /** The title of the alert. */
    title: string;
    /** Runs with `false` when the alert is dismissed, so you can update your state. */
    onpresentedchange?: DetailHandler<boolean>;
    /** Presents the element while the bound value is true, and sets the value to false when the user dismisses it. @bind presentedchange */
    "bind:presented"?: boolean;
  };
  /** Shows a confirmation before the user swipes away the sheet or popover it's inside, or taps outside it, for as long as it's rendered, so render it only while there are unsaved changes. Its `button` children are its actions: a `cancel` button keeps the presentation open, and any other button runs its `onclick` and then closes the presentation. Its `p` children are its message. It works on every supported iOS version, and on macOS it uses `.dismissalConfirmationDialog`. */
  dismissalconfirmation: {
    /** The title of the dialog. */
    title: string;
  };
  /** A `.confirmationDialog` anchored to the element it's inside, with `button` children as its actions. */
  confirmationdialog: {
    /** The title of the dialog. */
    title: string;
    /** Shows or hides the title: `automatic`, `visible`, or `hidden`, or a boolean. */
    titlevisibility?: BarVisibility;
    /** Runs with `false` when the dialog is dismissed, so you can update your state. */
    onpresentedchange?: DetailHandler<boolean>;
    /** Presents the element while the bound value is true, and sets the value to false when the user dismisses it. @bind presentedchange */
    "bind:presented"?: boolean;
  };
  /** A `.photosPicker` that shows the photo library while it's rendered, anchored to the element it's inside. The user's picks arrive as `File` objects, and the app doesn't need permission to read the library. */
  photospicker: {
    /** The kinds of items the picker shows: `images`, `videos`, `livePhotos`, `screenshots`, `screenRecordings`, `slomoVideos`, `timelapseVideos`, `cinematicVideos`, `panoramas`, `depthEffectPhotos`, or `bursts`, or an array of them to show any of those kinds. Defaults to every kind. */
    filter?: PhotosFilter | Array<PhotosFilter>;
    /** The most items the user can pick. Defaults to 1, and 0 means no limit. */
    maxcount?: number;
    /** How the picker hands over photos and videos whose format another app might not read, such as HEIC and HEVC: `automatic` lets the system decide, `current` keeps the format the item is stored in, and `compatible` converts it to a widely read format such as JPEG or H.264. */
    encoding?: "automatic" | "current" | "compatible";
    /** Runs with the picked items as `File` objects, in the order the user picked them. Each file reads its bytes only when you call `text()`, `arrayBuffer()`, `bytes()`, or `stream()`. */
    onpick?: DetailHandler<Array<File>>;
    /** Runs with a message when an item can't be loaded, such as a photo that's only in iCloud while the device is offline. The items that loaded still arrive through `onpick`. */
    onerror?: DetailHandler<string>;
    /** Runs with `false` when the picker closes, after `onpick` if the user picked something, so you can update your state. */
    onpresentedchange?: DetailHandler<boolean>;
    /** Presents the picker while the bound value is true, and sets the value to false when it closes. @bind presentedchange */
    "bind:presented"?: boolean;
  };
  /** A `.fileImporter` that shows the system's file browser while it's rendered, anchored to the element it's inside. The picked files arrive as `File` objects. */
  fileimporter: {
    /** The kinds of file the user can pick: MIME types such as `application/pdf` or `image/*`, file extensions such as `.csv`, or uniform type identifiers such as `public.json`. Pass an array, or a comma-separated string as in an HTML `accept` attribute. Defaults to any file. */
    accept?: string | Array<string>;
    /** Lets the user pick more than one file. */
    multiple?: boolean;
    /** Runs with the picked files as `File` objects. Each file reads its bytes only when you call `text()`, `arrayBuffer()`, `bytes()`, or `stream()`. */
    onpick?: DetailHandler<Array<File>>;
    /** Runs with a message when the files can't be opened, such as an iCloud file that can't download. */
    onerror?: DetailHandler<string>;
    /** Runs with `false` when the picker closes, after `onpick` if the user picked something, so you can update your state. */
    onpresentedchange?: DetailHandler<boolean>;
    /** Presents the picker while the bound value is true, and sets the value to false when it closes. @bind presentedchange */
    "bind:presented"?: boolean;
  };
  /** A `.fileExporter` that lets the user save a file to a folder they choose while it's rendered, anchored to the element it's inside. */
  fileexporter: {
    /** The file to save: a `File`, or a `Blob` such as `new Blob([text], { type: "text/plain" })`. Its `type` picks the kind of file to save. */
    file: Blob;
    /** The name the dialog suggests, which the user can change. Defaults to the `File`'s name. */
    filename?: string;
    /** Runs with the name the file was saved under. */
    onexport?: DetailHandler<string>;
    /** Runs with a message when the file can't be saved. */
    onerror?: DetailHandler<string>;
    /** Runs with `false` when the dialog closes, after `onexport` if the user saved the file, so you can update your state. */
    onpresentedchange?: DetailHandler<boolean>;
    /** Presents the picker while the bound value is true, and sets the value to false when it closes. @bind presentedchange */
    "bind:presented"?: boolean;
  };
  /** An `sn-search` search field, added to the navigation bar of the nearest screen. */
  "sn-search": {
    /** The text in the search field. */
    value?: string;
    /** Milliseconds to wait after the user stops typing before `oninput` runs, such as `300` for a search that calls a server. Defaults to 0, which runs it on every change. Pressing Search or picking a suggestion sends the text right away. */
    debounce?: number;
    /** Runs with the new text on each change, or after the `debounce` delay. */
    oninput?: DetailHandler<string>;
    /** Keeps your state in sync with `value`, in both directions. @bind input */
    "bind:value"?: string;
    /** Runs when the user presses Search or picks a suggestion. */
    onsubmit?: DetailHandler;
    /** The placeholder text of the search field. */
    prompt?: string;
    /** Where the search field appears: `automatic`, `sn-toolbar`, `sidebar`, or `navigationBarDrawer`. */
    placement?: "automatic" | "toolbar" | "sidebar" | "navigationBarDrawer";
    /** In the `navigationBarDrawer` placement, `always` keeps the field showing on iOS 26 and later. `automatic` lets it hide until the user scrolls down. */
    drawer?: "automatic" | "always";
    /** Whether the user is searching, such as after tapping the field. */
    presented?: boolean;
    /** Runs when the user starts or cancels a search, with the new `presented` value. */
    onpresentedchange?: DetailHandler<boolean>;
    /** Keeps your state in sync with `presented`, in both directions. @bind presentedchange */
    "bind:presented"?: boolean;
    /** The tokens in the search field. */
    tokens?: Array<SearchToken>;
    /** Runs when the user adds or removes a token, with the new list of tokens. */
    ontokenschange?: DetailHandler<Array<SearchToken>>;
    /** Keeps your state in sync with `tokens`, in both directions. @bind tokenschange */
    "bind:tokens"?: Array<SearchToken>;
    /** Tokens the user can add, shown as suggestions. */
    suggestedtokens?: Array<SearchToken>;
    /** The scope buttons shown below the search field. */
    scopes?: Array<SearchScope>;
    /** The `value` of the selected scope. */
    scope?: string;
    /** Runs when the user picks a scope, with the scope's value. */
    onscopechange?: DetailHandler<string>;
    /** Keeps your state in sync with `scope`, in both directions. @bind scopechange */
    "bind:scope"?: string;
    /** When the scope buttons appear: `automatic`, `onTextEntry`, or `onSearchPresentation`. */
    scopeactivation?: "automatic" | "onTextEntry" | "onSearchPresentation";
    /** On iOS 26 and later, `always` collapses the search field into a toolbar button. Defaults to `automatic`, which lets the system decide. */
    minimize?: "automatic" | "always";
  };
  /** A `.toolbar` whose children become toolbar items of the element it sits in, such as a screen, a dialog, or a section of a page. Put it next to an `input` with `placement="keyboard"` to show a bar above the keyboard while the field has focus. */
  "sn-toolbar": {
    /** Where the toolbar items go: `trailing` (the default), `leading`, `principal`, `bottom`, `keyboard`, or a semantic placement such as `primaryAction`. */
    placement?: ToolbarPlacement;
    /** Which items stay in the bar when it can't fit them all, on iOS 27 and later: `high` items stay longest, and `low` items move into the More menu first. */
    visibilitypriority?: "automatic" | "low" | "high";
    /** Lets the user rearrange and remove the toolbar's items on iPad, and saves their choices under this ID. Give each item an `id`. */
    customizationid?: string;
  };
  /** A `ToolbarSpacer` that separates toolbar items on iOS 26 and later. */
  "sn-toolbar-spacer": {
    /** The placement of the toolbar that the spacer sits in. Use the same placement as the toolbar items around it. */
    placement?: ToolbarPlacement;
    /** `flexible` pushes the items apart, and `fixed` leaves a fixed gap between them. */
    variant?: "flexible" | "fixed";
  };
  /** A `TabView` that shows the `sn-tab` whose `value` matches `selection`. */
  "sn-tabs": Modifiers & {
    /** The `value` of the selected tab. Without it, the first tab is selected. */
    selection?: string | number;
    /** Runs when the user switches tabs, with the `value` of the new tab. */
    onselectionchange?: DetailHandler<string | number>;
    /** Keeps your state in sync with `selection`, in both directions. @bind selectionchange */
    "bind:selection"?: string | number;
    /** The tab view style: `automatic`, `page`, `sidebarAdaptable`, or `tabBarOnly`. */
    variant?: "automatic" | "page" | "sidebarAdaptable" | "tabBarOnly";
    /** Shows page dots below the tabs when `variant` is `page`: `automatic`, `visible`, or `hidden`, or a boolean. */
    indexdisplay?: BarVisibility;
    /** On iOS 26 and later, shrinks the tab bar while the user scrolls: `automatic`, `never`, `onScrollDown`, or `onScrollUp`. */
    minimize?: "automatic" | "never" | "onScrollDown" | "onScrollUp";
    /** Lets the user rearrange and hide tabs on iPad, where the sidebar shows an Edit button, and saves their choices under this ID. Give each tab a `value` so it keeps its place when you change your tabs. */
    customizationid?: string;
    /** Where the tabs start when `variant` is `sidebarAdaptable`: `sidebar`, `tabBar`, or `automatic` to let the system decide. On iPad the user can still switch between the two. On iOS 27, macOS 27, and visionOS 27 and later, devices that show only one of the two use it to pick which one, though an iPhone in compact width keeps the tab bar and macOS has no `sidebar`. */
    defaultplacement?: "automatic" | "tabBar" | "sidebar";
  };
  /** A `.tabViewBottomAccessory` on iOS 26: a bar above the tab bar, such as a now-playing control, that moves into the tab bar when the tab bar shrinks. Put it inside an `sn-tabs`. Its children are its content, and it shows for as long as it's rendered. @platform ios */
  "ios:tab-accessory": {
    /** Runs with `expanded` when the accessory sits above the tab bar and with `inline` when it moves into the shrunken tab bar, so you can show less in it. */
    onplacementchange?: DetailHandler<"expanded" | "inline">;
  };
  /** A `.tabViewSidebarBottomBar`: content pinned to the bottom of an `sn-tabs`'s sidebar on iPad, such as an account button. Its children are its content. */
  "ios:sidebar-bottom-bar": Record<string, never>;
  /** A `TabSection` that groups `sn-tab` children under a heading. */
  "sn-tab-group": {
    /** The title of the section. On iPad with `sidebarAdaptable`, it's a group in the sidebar. */
    title: string;
    /** What the user can change about the section when the `sn-tabs` has a `customizationid`: `reorderable` lets them move it but not hide it, and `disabled` keeps it where it is. @platform ios */
    customization?: "automatic" | "reorderable" | "disabled";
  };
  /** A `Tab` that appears in the nearest `sn-tabs`. */
  "sn-tab": Modifiers & {
    /** The title of the tab. */
    title: string;
    /** The SF Symbol name for the tab's icon. @platform ios */
    symbol?: string;
    /** The value that `selection` and `onselectionchange` use for this tab. Without it, the tab's position, starting at 0, is used. */
    value?: string | number;
    /** A number or a short label shown on the tab. `0` or an empty string hides it. */
    badge?: string | number;
    /** `search` makes this the search tab, which iOS 26 sets apart at the end of the tab bar. */
    role?: "search";
    /** Whether the tab starts in the tab bar. `hidden` shows it only in the sidebar until the user adds it to the tab bar. @platform ios */
    defaultvisibility?: "automatic" | "visible" | "hidden";
    /** What the user can change about the tab when the `sn-tabs` has a `customizationid`: `reorderable` lets them move it but not hide it, and `disabled` keeps it where it is. @platform ios */
    customization?: "automatic" | "reorderable" | "disabled";
  };
  /** A `.swipeActions` modifier that adds its `button` children as the swipe actions of the enclosing list row. A row can have one for each edge. */
  "sn-swipe-actions": {
    /** The edge of the row that the swipe starts from: `leading` or `trailing`. */
    edge?: "leading" | "trailing";
    /** Set to `false` so a long swipe only reveals the actions instead of running the first one. Defaults to `true`. */
    fullswipe?: boolean;
  };
  /** Buttons for an `sn-section` or `sn-tab-group`, like SwiftUI's `sectionActions`. Its `button` children appear after the section's rows on iOS, and when the pointer is over the section on macOS. */
  "sn-section-actions": Record<string, never>;
  /** A `.contextMenu` that opens its children as a menu when the user touches and holds the element, or right-clicks it on Mac. */
  contextmenu: Record<string, never>;
  /** An `.accessibilityRepresentation`: Its children replace how assistive technologies see the element that contains it, and they are never drawn. For example, an `input type="range"` inside it makes a custom rating control read and adjust as a slider. */
  a11yrepresentation: Record<string, never>;
  /** The `.contextMenu` preview: a custom view shown above the menu in place of the element. */
  preview: Record<string, never>;
  /** The view under the finger while the user drags its parent, which has `draggable`, in place of the parent itself. */
  dragpreview: Record<string, never>;
  /** A `.sceneAccessory`: content the system can show outside the app's window, on an external display (`external`) or while the app is capturing from the camera (`camera`). Put it inside any element, and its children become its content. The system decides when to show it, so the app must work without it. iOS 27 and later, and iOS 27.1 for `camera`. @platform ios */
  "ios:scene-accessory": {
    /** `external` shows non-interactive content on an external display or over AirPlay. `camera` shows content the user can interact with while the app captures from the camera, such as a teleprompter. Defaults to `external`. */
    variant?: "external" | "camera";
    /** Whether the system may show the accessory when it's available. Defaults to `true`. */
    enabled?: boolean;
    /** Runs with the new value when the system turns the accessory on or off. */
    onenabledchange?: DetailHandler<boolean>;
    /** Keeps your state in sync with `enabled`, in both directions. @bind enabledchange */
    "bind:enabled"?: boolean;
    /** Runs with `true` when the system can show the accessory, such as when an external display connects, and with `false` when it no longer can. */
    onavailabilitychange?: DetailHandler<boolean>;
  };
  /** A `VStack`: lays out its children in a vertical column. */
  vstack: Modifiers & {
    /** The space between children, in points. Leave it out for SwiftUI's default spacing. */
    spacing?: number;
    /** The horizontal alignment of the children, such as `leading`, `center`, or `trailing`. */
    alignment?: HorizontalAlignment;
  };
  /** An `HStack`: lays out its children in a horizontal row. */
  hstack: Modifiers & {
    /** The space between children, in points. Leave it out for SwiftUI's default spacing. */
    spacing?: number;
    /** The vertical alignment of the children: `top`, `center`, `bottom`, `firstTextBaseline`, or `lastTextBaseline`. */
    alignment?: VerticalAlignment;
  };
  /** A wrapping layout: it puts its children in rows and starts a new row when the next child doesn't fit the width, the way words wrap in a paragraph. `spacing` sets the gap between children in a row, `linespacing` sets the gap between rows, and `alignment` sets how each row is aligned. */
  flowstack: Modifiers & {
    /** The space between children in a row, in points. Defaults to 8. */
    spacing?: number;
    /** The space between rows, in points. Defaults to `spacing`. */
    linespacing?: number;
    /** How each row sits in the width: `leading`, `center`, or `trailing`. */
    alignment?: "leading" | "center" | "trailing";
  };
  /** An `AnyLayout`: lays out its children as a `vstack`, `hstack`, `zstack`, or `flowstack`, picked by `layout`. Changing `layout` moves the same children to their new places instead of creating them again, so they keep their state and, inside `withAnimation`, slide to where the new layout puts them. */
  anylayout: Modifiers & {
    /** The layout to use: `vstack`, `hstack`, `zstack`, or `flowstack`. Defaults to `vstack`. */
    layout?: "vstack" | "hstack" | "zstack" | "flowstack";
    /** The space between children, in points. Leave it out for SwiftUI's default spacing, or 8 points in a `flowstack`. A `zstack` ignores it. */
    spacing?: number;
    /** The space between rows of a `flowstack`, in points. Defaults to `spacing`. */
    linespacing?: number;
    /** Where the children sit, such as `topLeading`. A `vstack` uses the horizontal part, an `hstack` uses the vertical part, a `zstack` uses both, and a `flowstack` uses the horizontal part to align each row. Each layout defaults to `center`, except a `flowstack`, which defaults to `leading`. */
    alignment?: LayerAlignment;
  };
  /** An `ArrangementView` (iOS 27.1 and later): arranges a `primary` and a `secondary` child for the space it gets, such as side by side on the open iPhone Duo and stacked when it's closed. Before iOS 27.1, and on Mac Catalyst, macOS, and visionOS, it falls back to a stack. Don't put it inside an `sn-list`, `scrollview`, or `form`, or around an `sn-stack`, `sn-split`, or `sn-tabs`; SwiftUI doesn't support those, and a debug build warns about them. */
  "ios:arrangement": Modifiers & {
    /** How it arranges its parts: `split` (the default) puts them side by side or one above the other, and `overlay` layers the primary part over the secondary part and can move them side by side when there's room, as on an unfolded iPhone Duo. */
    variant?: "split" | "overlay";
    /** The directions it may split in: `horizontal`, `vertical`, or `both` (the default). */
    axes?: ContainerAxes;
  };
  /** The main part of an `ios:arrangement`. In an `overlay` arrangement, it's in front. */
  primary: ArrangementPart;
  /** The second part of an `ios:arrangement`. In an `overlay` arrangement, it's behind the primary part. */
  secondary: ArrangementPart;
  /** A layout that puts its children in one row when their ideal widths fit the width, and in a column otherwise. It keeps one set of children, so a child with a `matchedid` keeps morphing when the layout switches, which a `viewthatfits` with two copies of the children can't do. */
  reflowstack: Modifiers & {
    /** The space between children in either direction, in points. Defaults to 8. */
    spacing?: number;
    /** Where the children sit: the vertical part, such as `top` or `bottom`, aligns them in a row, and the horizontal part, such as `leading` or `trailing`, aligns them in a column. Defaults to `center`. */
    alignment?: LayerAlignment;
  };
  /** A CSS box that lays out its children with block, flexbox, or grid layout, based on its classes and `style`, the same way a browser does. The sectioning elements `section`, `header`, `footer`, `nav`, `main`, `article`, and `aside` render as the same CSS box as `div`. */
  div: HTMLModifiers;
  /** A thematic section of a page, which lays out like a `div`. */
  section: HTMLModifiers;
  /** Introductory content, such as a title or navigation, which lays out like a `div` except as a direct child of an `sn-section`, where it fills the section's header. */
  header: HTMLModifiers;
  /** Closing content, such as an author or links, which lays out like a `div` except as a direct child of an `sn-section`, where it fills the section's footer. */
  footer: HTMLModifiers;
  /** A block of navigation links, which lays out like a `div`. */
  nav: HTMLModifiers;
  /** The main content of a page, which lays out like a `div`. */
  main: HTMLModifiers;
  /** A self-contained piece of content, such as a post or a card, which lays out like a `div`. */
  article: HTMLModifiers;
  /** Content related to what's around it, such as a sidebar, which lays out like a `div`. */
  aside: HTMLModifiers;
  /** A `ZStack`: layers its children on top of each other. */
  zstack: Modifiers & {
    /** The alignment of the children on both axes, such as `center`, `topLeading`, or `leadingFirstTextBaseline`. */
    alignment?: LayerAlignment;
  };
  /** A `Rectangle` shape. */
  rectangle: ShapeAttributes;
  /** A `RoundedRectangle` shape. */
  roundedrectangle: ShapeAttributes & {
    /** The corner radius in points. Defaults to 8. */
    cornerradius?: number;
  };
  /** An `UnevenRoundedRectangle` shape, with its own radius for each corner. */
  unevenroundedrectangle: ShapeAttributes & {
    /** The radius in points of the top leading corner. Defaults to 0. */
    topleading?: number;
    /** The radius in points of the top trailing corner. Defaults to 0. */
    toptrailing?: number;
    /** The radius in points of the bottom leading corner. Defaults to 0. */
    bottomleading?: number;
    /** The radius in points of the bottom trailing corner. Defaults to 0. */
    bottomtrailing?: number;
  };
  /** A `Circle` shape. */
  circleshape: ShapeAttributes;
  /** An `Ellipse` shape. */
  ellipseshape: ShapeAttributes;
  /** A `Capsule` shape, with fully rounded ends. */
  capsule: ShapeAttributes;
  /** A `Path` shape drawn from SVG path data. */
  pathshape: ShapeAttributes & {
    /** SVG path data for the shape. Every path command is supported, including arcs. */
    d: string;
    /** The SVG `viewBox`, such as `0 0 24 24`. With it, the path scales to fit the frame. Without it, the path is drawn at its own coordinates. */
    viewBox?: string;
  };
  /** A `Canvas` that draws its SVG children, such as `path`, `rect`, `circle`, and `text`, in one pass, the same way an `svg` does. It fills the space it's offered, like SwiftUI's `Canvas`, and draws in points from its top-left corner. To give several children the same `fill` or `stroke`, wrap them in a `g`. */
  canvasview: Modifiers & {
    /** The coordinates of the drawing, such as `0 0 100 100`. They scale to fit the canvas, keep their aspect ratio, and are centered. Without it, the children draw in points. */
    viewBox?: string;
  };
  /** A `LazyVStack`: a vertical stack that creates its children as they scroll into view. */
  lazyvstack: Modifiers & {
    /** The space between children, in points. Leave it out for SwiftUI's default spacing. */
    spacing?: number;
    /** The horizontal alignment of the children, such as `leading`, `center`, or `trailing`. */
    alignment?: HorizontalAlignment;
    /** Keeps the headers, the footers, or both on screen while their rows scroll: `headers`, `footers`, or `both`. */
    pinned?: Pinned;
  };
  /** A `LazyHStack`: a horizontal stack that creates its children as they scroll into view. */
  lazyhstack: Modifiers & {
    /** The space between children, in points. Leave it out for SwiftUI's default spacing. */
    spacing?: number;
    /** The vertical alignment of the children: `top`, `center`, `bottom`, `firstTextBaseline`, or `lastTextBaseline`. */
    alignment?: VerticalAlignment;
    /** Keeps the headers, the footers, or both on screen while their items scroll: `headers`, `footers`, or `both`. */
    pinned?: Pinned;
  };
  /** A `LazyVGrid`: a grid of columns that creates its children as they scroll into view. */
  lazyvgrid: Modifiers & {
    /** The columns: a number of equal flexible columns, or an array of column items. An item is a number for a fixed width, `{ min, max }` for a flexible column, `{ fixed }` for a fixed width, or `{ adaptive }` for as many columns of at least that width as fit. */
    columns?: number | Array<GridItem>;
    /** The space between columns and rows, in points. */
    spacing?: number;
    /** The horizontal alignment of the content in each column. */
    alignment?: HorizontalAlignment;
    /** Keeps the headers, the footers, or both on screen while their items scroll: `headers`, `footers`, or `both`. */
    pinned?: Pinned;
  };
  /** A `LazyHGrid`: a grid of rows that creates its children as they scroll into view. */
  lazyhgrid: Modifiers & {
    /** The rows: a number of equal flexible rows, or an array of row items. An item is a number for a fixed height, `{ min, max }` for a flexible row, `{ fixed }` for a fixed height, or `{ adaptive }` for as many rows of at least that height as fit. */
    rows?: number | Array<GridItem>;
    /** The space between rows and columns, in points. */
    spacing?: number;
    /** The vertical alignment of the content in each row. */
    alignment?: VerticalAlignment;
    /** Keeps the headers, the footers, or both on screen while their items scroll: `headers`, `footers`, or `both`. */
    pinned?: Pinned;
  };
  /** A `Grid`: lays out its `gridrow` children as a table whose columns line up across rows. */
  grid: Modifiers & {
    /** The alignment of each child within its grid cell, such as `center` or `topLeading`. */
    alignment?: LayerAlignment;
    /** The horizontal and vertical space between cells, in points. `hspacing` and `vspacing` override each one. */
    spacing?: number;
    /** The horizontal space between columns, in points. Overrides `spacing`. */
    hspacing?: number;
    /** The vertical space between rows, in points. Overrides `spacing`. */
    vspacing?: number;
  };
  /** A `GridRow`: one row of a `grid`. */
  gridrow: Modifiers & {
    /** The vertical alignment of the cells in this row. */
    alignment?: VerticalAlignment;
  };
  /** A `ViewThatFits`: shows the first child that fits in the available space. */
  viewthatfits: Modifiers & {
    /** The axes checked for fit: `horizontal`, `vertical`, or `both`. */
    axes?: "horizontal" | "vertical" | "both";
  };
  /** A `Group`: applies its modifiers to its children without adding a container. */
  group: Modifiers;
  /** A `ControlGroup`: joins its controls, such as buttons, into one control. */
  "sn-control-group": Modifiers & {
    /** The title of the group, which a `label` child that holds no control replaces when you want a custom title. */
    title?: string;
  };
  /** A `ScrollView`: scrolls its children, vertically by default. */
  scrollview: Modifiers &
    ScrollOptions & {
      /** The directions in which the content scrolls: `vertical` (the default), `horizontal`, or `both`. */
      axes?: "vertical" | "horizontal" | "both";
      /** Stops scrolling at each screen-sized page with `paging`, or at the start of each child of the stack inside it with `view`. */
      snap?: "paging" | "view";
    };
  /** A `List`: a scrolling list of rows that can be selected, edited, and refreshed. */
  "sn-list": Modifiers &
    ScrollOptions &
    RowEdits &
    ListSelection & {
      /** The list style: `automatic`, `plain`, `inset`, `grouped`, `insetGrouped`, or `sidebar`. */
      variant?:
        | "automatic"
        | "plain"
        | "inset"
        | "grouped"
        | "insetGrouped"
        | "sidebar";
      /** Turns edit mode on or off. */
      editing?: boolean;
      /** Runs when SwiftUI turns edit mode on or off, with the new `editing` value. */
      oneditingchange?: DetailHandler<boolean>;
      /** Keeps your state in sync with `editing`, in both directions. @bind editingchange */
      "bind:editing"?: boolean;
      /** Shows or hides the section index along the trailing edge, for sections that have an `indexlabel`. */
      sectionindex?: BarVisibility;
      /** `hidden` or `false` removes the system background behind the rows, so a `containerbackground` or the element's own background shows through, like SwiftUI's `scrollContentBackground(.hidden)`. Also takes `automatic` and `visible`. */
      scrollcontentbackground?: BarVisibility;
      /** The space between rows in points, like SwiftUI's `listRowSpacing`. iOS and visionOS only. */
      rowspacing?: number;
    };
  /** A `Table`: rows of data in columns with headers, which the user can select and sort. Its `sn-table-column` children define the columns, and each `sn-table-row` child is a row. On iPhone and in other compact widths, a table shows only its first column. */
  "sn-table": Modifiers &
    ListSelection & {
      /** The column the rows are sorted by, as `{ column, order }`: the column's `id` (or its position when it has none) and `forward` or `reverse`. Setting `sort`, `onsortchange`, or `bind:sort` makes the column headers sortable. The table doesn't reorder the rows itself, so sort your array when it changes. */
      sort?: TableSort | null;
      /** Runs when the user taps a column header to sort by it, with the new `{ column, order }`. */
      onsortchange?: DetailHandler<TableSort>;
      /** Keeps your state in sync with `sort`, in both directions. @bind sortchange */
      "bind:sort"?: TableSort | null;
    };
  /** A `TableColumn` in an `sn-table`: a column with a header. Each row's child elements fill the columns in order. */
  "sn-table-column": {
    /** Identifies the column in the table's `sort`. Without it, the column's position, counting from 0, identifies it. */
    id?: string;
    /** The header of the column. */
    title: string;
    /** The width of the column in points, or `{ min, ideal, max }` for a range. */
    width?: number | { min?: number; ideal?: number; max?: number };
  };
  /** A `TableRow` in an `sn-table`. Its child elements are its cells, one for each `sn-table-column` in order. */
  "sn-table-row": {
    /** The value the table's `selection` holds when this row is selected. */
    tag?: string | number;
  };
  /** A `TipView`: shows a TipKit tip inline, with a button that closes it. */
  "ios:tip": Modifiers & {
    /** The tip to show. */
    tip: Tip;
  };
  /** An `EditButton`: switches the lists on its screen in and out of edit mode, labeled Edit or Done in the user's language. Put it in an `sn-toolbar`. A list's `editing`, `oneditingchange`, and `bind:editing` follow it. iOS only. */
  "sn-edit-button": Modifiers;
  /** A `Spacer`: takes up the free space along the axis of its stack. */
  spacer: Modifiers & {
    /** The minimum length of the spacer in points. It never shrinks below this length. */
    minlength?: number;
  };
  /** A `Label`: shows a title with an icon. */
  "sn-label": Modifiers & {
    /** The title of the label. */
    title?: string;
    /** The SF Symbol name for the icon. @platform ios */
    symbol?: string;
    /** The icon as an `asset:` URL of an image in the asset catalog, such as `asset:Logo`. */
    src?: string;
    /** What the label shows: `automatic`, `titleOnly`, `iconOnly`, or `titleAndIcon`. */
    variant?: "automatic" | "titleOnly" | "iconOnly" | "titleAndIcon";
  };
  /** A `ShareLink`: opens the share sheet for its `item` when tapped. */
  "sn-share": Modifiers & {
    /** What to share: a URL or text, a `File` or `Blob`, or an array of them to share together. */
    item: string | Blob | Array<string | Blob>;
    /** The title and image that the share sheet shows when you share one item. `image` takes a `File`, a `Blob`, or a `blob:` or `file:` URL. A file's preview shows its name, and a photo is used as the image. */
    preview?: { title?: string; image?: Blob | string };
    /** The subject line of a shared email. */
    subject?: string;
    /** The message that is shared with the item. */
    message?: string;
    /** The text of the link. Use children instead to set a custom label. */
    title?: string;
  };
  /** The icon of an `sn-label`. Its children are the icon. */
  icon: Record<string, never>;
  /** A `Button`: runs `onclick` when tapped. */
  button: HTMLModifiers & {
    /** What the button does in a `form`: `submit` submits it, `reset` resets it, and `button` does neither, but inside a `form` it defaults to `submit`. */
    type?: "submit" | "reset" | "button";
    /** The name that `new FormData(form, submitter)` gives the button's `value` when the button submits the form. */
    name?: string;
    /** The value that `new FormData(form, submitter)` records under the button's `name`. */
    value?: string;
    /** The button style:`automatic`, `borderless` (the default), `plain`, `bordered`, `prominent`, `glass`, or `glassProminent`. The glass styles need iOS 26 and fall back to `bordered` and `prominent` on earlier versions. */
    variant?:
      | "automatic"
      | "borderless"
      | "plain"
      | "bordered"
      | "prominent"
      | "glass"
      | "glassProminent";
    /** The role of the button: `destructive` or `cancel`, or `confirm` and `close` on iOS 26 and later. */
    role?: "destructive" | "cancel" | "confirm" | "close";
    /** The shape of a bordered or glass button: `automatic`, `capsule`, `roundedRectangle`, `circle`, or a corner radius in points. */
    bordershape?:
      | "automatic"
      | "capsule"
      | "roundedRectangle"
      | "circle"
      | number;
    /** Runs `onclick` again and again while the button is held down, as a stepper does. */
    repeat?: boolean;
    /** A keyboard shortcut that triggers the button from a hardware keyboard, such as `cmd+s`, `cmd+shift+n`, or `escape`. Join modifiers (`cmd`, `shift`, `option`, and `ctrl`) and a key with `+`. `default` makes the button the default for the Return key, and `cancel` makes it the cancel button for the Escape key. On iPad, holding Command lists the shortcuts of buttons in menus and toolbars. */
    shortcut?: "default" | "cancel" | (string & {});
    /** Runs when the button is tapped. */
    onclick?: EventHandler<PointerEvent, ButtonElement>;
  };
  /** An icon from an icon set: an SF Symbol on Apple platforms, or a vector icon drawn as a native path. */
  "sn-icon": Modifiers & {
    /** The icon, as `set:name` such as `lucide:heart`, `sf:heart.fill`, or `app:logo`, or an alias such as `favorite`. A name without a set uses the platform's default set. */
    name: IconName;
    /** The icon on iOS, when it differs from `name`, such as `sf:heart.fill`. */
    ios?: IconName;
    /** The icon on Android, when it differs from `name`, such as `material-symbols:favorite`. */
    android?: IconName;
    /** The icon on the web, when it differs from `name`, such as `lucide:heart`. */
    web?: IconName;
    /** The side length in points. An SF Symbol uses it as its font size, and a vector icon uses it as its frame. */
    size?: number;
    /** The stroke width of a vector icon, in the icon's own units, where most sets use 24. A smaller value draws a lighter line. SF Symbols ignore it. */
    strokewidth?: number;
    /** The accessibility label that VoiceOver reads, such as `Delete to-do`. Without it, VoiceOver reads the symbol's built-in description. */
    label?: string;
    /** A value from 0 to 1 that fills a variable symbol, such as `wifi`, part of the way. */
    value?: number;
    /** Symbol variants: `fill`, `slash`, `circle`, `square`, or `rectangle`. Combine them with a space, such as `circle fill`. */
    variant?: SymbolVariant | `${SymbolVariant} ${SymbolVariant}`;
    /** The rendering mode: `monochrome`, `hierarchical`, `palette`, or `multicolor`. */
    rendering?: "monochrome" | "hierarchical" | "palette" | "multicolor";
    /** Up to three colors for the `palette` rendering mode. */
    colors?: Array<Color>;
    /** An animation for the symbol: `bounce`, `pulse`, `variableColor`, `breathe`, `rotate`, `wiggle`, `scale`, `appear`, or `disappear`. Without `trigger`, it repeats while `active` is `true`. `appear` draws the symbol in when it first shows up and whenever `active` turns `true`, and keeps it hidden while `active` is `false`. `disappear` hides the symbol while `active` is `true` and draws it back in when `active` turns `false`. Both ignore `trigger`. */
    effect?:
      | "bounce"
      | "pulse"
      | "variableColor"
      | "breathe"
      | "rotate"
      | "wiggle"
      | "scale"
      | "appear"
      | "disappear";
    /** When this value changes, `effect` plays once instead of repeating. `scale` scales the symbol up and back down. */
    trigger?: string | number | boolean;
    /** Whether a repeating `effect` runs. Defaults to `true`. With `appear`, the symbol shows while `active` is `true`, and with `disappear`, it's hidden while `active` is `true`. */
    active?: boolean;
    /** Whether `effect` animates the symbol's layers one after another (`byLayer`) or the whole symbol at once (`wholeSymbol`). Without it, each effect uses its own default. `variableColor` always animates by layer. */
    effectscope?: "byLayer" | "wholeSymbol";
  };
  /** A `TextEditor`: an editable area for many lines of text that scrolls. Give it a `height`. */
  textarea: FormControl &
    TextValue &
    TextSelectable &
    TextEntry & {
      /** `hidden` or `false` removes the editor's system background so the element's own background shows through, like SwiftUI's `scrollContentBackground(.hidden)`. Also takes `automatic` and `visible`. */
      scrollcontentbackground?: BarVisibility;
      /** Runs when the editor loses focus after the user changed the text. */
      onchange?: EventHandler<Event, TextControlElement>;
    };
  /** A `Section`: groups rows under an optional `header` and `footer`, in a `form` or an `sn-list`. */
  "sn-section": Modifiers &
    RowEdits & {
      /** The header shown above the rows. A `header` child can replace it with custom content. */
      header?: string;
      /** The footer shown below the rows. A `footer` child can replace it with custom content. Collapsible sections leave it out. */
      footer?: string;
      /** A letter for this section in the list's section index, on iOS 26 and later. */
      indexlabel?: string;
      /** Whether the section shows its rows. Setting `expanded`, `onexpandedchange`, or `bind:expanded` makes the section collapsible, like SwiftUI's `Section(isExpanded:)`. In a `sidebar` list, the user collapses it from its header. A collapsible section has no footer. */
      expanded?: boolean;
      /** Runs when the user expands or collapses the section, with the new `expanded` value. */
      onexpandedchange?: DetailHandler<boolean>;
      /** Keeps your state in sync with `expanded`, in both directions. @bind expandedchange */
      "bind:expanded"?: boolean;
    };
  /** The background of its parent element, drawn behind the parent at its size. The parent's opacity and transforms apply to it too, but its clip shape, border, and shadow don't. */
  background: {
    /** Where the background sits, such as `center` (the default) or a corner such as `bottomTrailing`. */
    alignment?: LayerAlignment;
    /** The name of an anchor that a native component inside the parent publishes with `.svelteAnchor(name)`. The background then sits behind that part of the component, with `alignment` applied within it, and shows nothing until the anchor appears. */
    anchor?: string;
  };
  /** The overlay of its parent element, drawn in front of the parent at its size. The parent's opacity and transforms apply to it too, but its clip shape, border, and shadow don't. */
  overlay: {
    /** Where the overlay sits, such as `center` (the default) or a corner such as `bottomTrailing`. */
    alignment?: LayerAlignment;
    /** The name of an anchor that a native component inside the parent publishes with `.svelteAnchor(name)`. The overlay then sits against that part of the component, with `alignment` applied within it, and shows nothing until the anchor appears. */
    anchor?: string;
  };
  /** The mask of its parent element: the parent is masked by this element's content. */
  maskview: {
    /** Where the mask sits relative to the parent, such as `center` or `bottom`. */
    alignment?: LayerAlignment;
  };
  /** A `GlassEffectContainer`: renders the Liquid Glass of its children together on iOS 26 and later. @platform ios */
  "ios:glass-effect": Modifiers & {
    /** The distance in points at which nearby glass shapes blend into one. */
    spacing?: number;
  };
  /** A `.safeAreaInset`: pins its content to one edge of its parent and insets the rest of the parent's content to make room. */
  safeareainset: {
    /** The edge of the parent to pin the content to: `top`, `bottom` (the default), `leading`, or `trailing`. */
    edge?: Edge;
    /** The alignment of the content along the edge. */
    alignment?: HorizontalAlignment | VerticalAlignment;
    /** The space in points between the content and the rest of the parent's content. */
    spacing?: number;
  };
  /** A `.safeAreaBar`: pins its content to one edge of its parent, like `safeareainset`, and on iOS 26 and later it also gives the bar the scroll edge effect, so the content that scrolls under it fades out. Earlier iOS versions draw it as a `safeareainset`. */
  safeareabar: {
    /** The edge of the parent to pin the content to: `top`, `bottom` (the default), `leading`, or `trailing`. */
    edge?: Edge;
    /** The alignment of the content along the edge. */
    alignment?: HorizontalAlignment | VerticalAlignment;
    /** The space in points between the content and the rest of the parent's content. */
    spacing?: number;
  };
  /** A `ProgressView`: shows a bar filled to `value` out of `max`, or a spinner when there's no `value`. */
  progress: HTMLModifiers & {
    /** The progress so far, up to `max`. Leave it out for a spinner. */
    value?: number;
    /** The value that means complete. Defaults to 1. */
    max?: number;
  };
  /** Shows a calendar where the user picks one day, or several days when `multiple` is set. */
  "sn-date-picker": Modifiers & {
    /** The earliest day the user can pick, as a `Date` or an ISO 8601 string. */
    min?: Date | string;
    /** The latest day the user can pick, as a `Date` or an ISO 8601 string. */
    max?: Date | string;
  } & (
      | {
          /** Leave it out, or set it to `false`, to pick one day. */
          multiple?: false;
          /** The picked day as a `YYYY-MM-DD` string that doesn't depend on the time zone. */
          value?: string;
          /** Keeps your state in sync with `value`, in both directions. @bind change */
          "bind:value"?: string;
          /** Runs with the day when the user picks one. */
          onchange?: DetailHandler<string>;
        }
      | {
          /** Set it to `true` to let the user tap several days on and off, as a `MultiDatePicker`. */
          multiple: true;
          /** The picked days as `YYYY-MM-DD` strings that don't depend on the time zone. */
          value?: Array<string>;
          /** Keeps your state in sync with `value`, in both directions. @bind change */
          "bind:value"?: Array<string>;
          /** Runs when the user taps a day on or off, with the new array of days. */
          onchange?: DetailHandler<Array<string>>;
        }
    );
  /** A `meter` shows a value between `min` and `max` on a circular or linear scale. */
  meter: HTMLModifiers & {
    /** The current value, kept between `min` and `max`. */
    value?: number;
    /** The lowest value. Defaults to 0. */
    min?: number;
    /** The highest value. Defaults to 1. */
    max?: number;
    /** Short text shown for the current value. */
    current?: string;
    /** Short text that appears at the low end of the meter. */
    minlabel?: string;
    /** Short text that appears at the high end of the meter. */
    maxlabel?: string;
    /** The meter style: `automatic`, `circular`, `circularCapacity`, `linear`, or `linearCapacity`. */
    variant?:
      | "automatic"
      | "circular"
      | "circularCapacity"
      | "linear"
      | "linearCapacity";
  };
  /** A `TimelineView`: redraws its children on a schedule that runs in Swift, so a clock can tick without JavaScript updating it each time. `time` children without a `value` show the time of each tick. */
  "sn-timeline": Modifiers & {
    /** How often the children redraw: `everysecond`, `everyminute`, `animation` (every frame), or `{ periodic: seconds }`. Ticks land on whole intervals, so `everyminute` ticks as each minute starts. Defaults to `everysecond`. */
    schedule?:
      | "everysecond"
      | "everyminute"
      | "animation"
      | { periodic: number };
    /** Stops the ticks. The children keep showing the time of the last tick. */
    paused?: boolean;
  };
  /** A `ContentUnavailableView`: an empty state with a symbol, a title, a description, and optional action buttons. */
  "sn-empty": Modifiers & {
    /** The title of the empty state. */
    title?: string;
    /** The SF Symbol shown above the title. @platform ios */
    symbol?: string;
    /** Explanatory text shown below the title. */
    description?: string;
    /** `search` shows the system's "No Results" message, and mentions `query` when it's set. */
    variant?: "automatic" | "search";
    /** The search text to mention in the `search` message. */
    query?: string;
  };
  /** A `Menu`: opens a menu of its children when tapped. */
  "sn-menu": Modifiers & {
    /** The menu shows its label with `symbol`, and a `label` child that holds no control replaces it when you want a custom label. */
    title?: string;
    /** The SF Symbol shown beside the title. @platform ios */
    symbol?: string;
    /** The menu button style: `automatic`, `button`, or `borderlessButton`. */
    variant?: "automatic" | "button" | "borderlessButton";
    /** The order of the menu items: `automatic`, `fixed`, or `priority`. */
    order?: "automatic" | "fixed" | "priority";
    /** Runs when the menu is tapped, instead of opening it. A long press still opens the menu. */
    onprimaryaction?: DetailHandler;
  };
}

type SVGNumber = number | `${number}`;
type SVGLength = SVGNumber | `${number}px` | `${number}em`;
/** SVG paint: a color, `currentColor` for the element's foreground color, or `none`. */
type SVGPaint = Color | "none" | "currentColor";
/** The presentation attributes, which an SVG element passes down to the shapes inside it. */
type SVGPresentation = {
  /** The paint inside a shape. Defaults to black. */
  fill?: SVGPaint;
  /** The opacity of the fill, from 0 to 1. */
  "fill-opacity"?: SVGNumber;
  /** How a path that crosses itself is filled: `nonzero` or `evenodd`. */
  "fill-rule"?: "nonzero" | "evenodd";
  /** The paint along a shape's outline. Defaults to none. */
  stroke?: SVGPaint;
  /** The opacity of the stroke, from 0 to 1. */
  "stroke-opacity"?: SVGNumber;
  /** The width of the stroke. Defaults to 1. */
  "stroke-width"?: SVGNumber;
  /** The shape of the stroke's ends: `butt`, `round`, or `square`. */
  "stroke-linecap"?: "butt" | "round" | "square";
  /** The shape of the stroke's corners: `miter`, `round`, or `bevel`. */
  "stroke-linejoin"?: "miter" | "round" | "bevel";
  /** The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`. */
  "stroke-dasharray"?: number | string;
  /** How far into the dash pattern the stroke starts. */
  "stroke-dashoffset"?: SVGNumber;
  /** The size of `text`, in points or `em`. Defaults to 16. */
  "font-size"?: SVGLength;
  /** The weight of `text`: `normal`, `bold`, or a number from 100 to 900. */
  "font-weight"?: SVGNumber | "normal" | "bold" | "lighter" | "bolder";
  /** The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. */
  "font-family"?: string;
  /** Where `text` sits relative to its `x`: `start`, `middle`, or `end`. */
  "text-anchor"?: "start" | "middle" | "end";
  /** Where `text` sits relative to its `y`. */
  "dominant-baseline"?:
    | "auto"
    | "alphabetic"
    | "middle"
    | "central"
    | "hanging"
    | "text-before-edge";
  /** Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`. */
  style?: string;
};
/** The attributes of an SVG element inside an `svg`. */
type SVGContent = SVGPresentation & {
  /** The opacity of the element and its children, from 0 to 1. */
  opacity?: SVGNumber;
  /** An SVG transform list, such as `translate(10 20) rotate(45)`. */
  transform?: string;
  /** `none` hides the element and its children. */
  display?: "none" | "inline";
  /** `hidden` hides the element and its children. */
  visibility?: "visible" | "hidden";
};
/** The text attributes of the text elements `p`, `h1` to `h6`, and `span`, which sit beside the shared typography modifiers. */
type TextAttributes = {
  /** The maximum number of lines. Leave it out for no limit. */
  lines?: number;
  /** Balances the lines of the text, so they come out an even width. The text-balance class sets this. */
  balanced?: boolean;
  /** The alignment of wrapped lines: `leading`, `center`, or `trailing`. */
  alignment?: "leading" | "center" | "trailing";
  /** Underlines the text. */
  underline?: boolean;
  /** Draws a line through the text. */
  strikethrough?: boolean;
  /** Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source. */
  markdown?: boolean | string;
  /** How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space. */
  whitespace?: "normal" | "pre-line" | "pre";
  /** Adjusts the tracking of the text, which is the space between letters, in points. */
  tracking?: number;
  /** Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. */
  baselineoffset?: number;
  /** The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set. */
  underlinestyle?: "solid" | "dotted" | "dashed";
  /** The color of the underline. Applies when `underline` is set. */
  underlinecolor?: Color;
  /** Uses digits of equal width, so numbers that change don't shift the text around them. */
  monospaceddigit?: boolean;
  /** The extra space between lines, in points. */
  linespacing?: number;
  /** Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`. */
  truncation?: "head" | "middle" | "tail";
  /** The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`. */
  minscale?: number;
  /** Lets the user select and copy the text. */
  selectable?: boolean;
  /** Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. */
  textreveal?:
    | number
    | {
        progress: number;
        /** The piece of text that fades in as the progress passes it: `character` (the default), `word`, or `line`. */
        unit?: "character" | "word" | "line";
      };
};
/** The text attributes that a span of markup reads, beside the shared typography modifiers. */
type MarkupText = HTMLModifiers &
  Pick<
    TextAttributes,
    | "underline"
    | "strikethrough"
    | "tracking"
    | "baselineoffset"
    | "underlinestyle"
    | "underlinecolor"
    | "monospaceddigit"
  >;
/** A block of markup, which lays out its inline children as text. */
type MarkupBlock = HTMLModifiers & TextAttributes;
type Bare = Record<string, never>;

/** The HTML and SVG elements that the host draws, with the attributes it reads. Any other HTML or SVG element or attribute fails `svelte-check` once `tsconfig.json` sets `svelteOptions.namespace` to `svelteNative`. */
export interface MarkupElements {
  /** A link inside an `svg` is a group, but elsewhere it pushes its screen through the file router, as in SvelteKit, when it points at a route `href` or at a web URL on one of the router's `hosts`, and it opens any other URL through the system. */
  a: MarkupText &
    SVGContent & {
      /** The URL that the link opens, or a route path such as `/items/1`, which the file router pushes. */
      href?: string;
      /** When the link navigates to a route, this replaces the current screen instead of pushing a new one, the same way SvelteKit does. Set it to `off` to push as usual. */
      "data-sveltekit-replacestate"?: "" | "off" | true;
      /** Runs when the user taps the link, before it navigates, which you can stop by calling `event.preventDefault()`. */
      onclick?: EventHandler<PointerEvent, LinkElement>;
    };
  /** Bold text. */
  b: MarkupText;
  /** A quotation, indented with a bar beside it. */
  blockquote: MarkupBlock;
  /** A line break inside text. */
  br: Bare;
  /** Monospaced text. */
  code: MarkupText;
  /** Struck-through text. */
  del: MarkupText;
  /** Italic text. */
  em: MarkupText;
  /** A heading in the `title` text style. */
  h1: MarkupBlock;
  /** A heading in the `title2` text style. */
  h2: MarkupBlock;
  /** A heading in the `title3` text style. */
  h3: MarkupBlock;
  /** A heading in the `headline` text style. */
  h4: MarkupBlock;
  /** A heading in the `subheadline` text style. */
  h5: MarkupBlock;
  /** A heading in the `footnote` text style. */
  h6: MarkupBlock;
  /** A divider. */
  hr: HTMLModifiers;
  /** Italic text. */
  i: MarkupText;
  /** An image from the app bundle, the asset catalog, or a URL, drawn in its frame, or as an inline image when it sits inside text. */
  img: HTMLModifiers & {
    /** The path of an image in the app bundle, such as `photos/beach.jpg`, an `asset:` URL of an image in the asset catalog, such as `asset:Logo`, or the URL of an image, such as `https://example.com/beach.jpg`. */
    src?: string;
    /** The label that VoiceOver reads for the image. An empty `alt` marks the image as decorative. */
    alt?: string;
    /** When to load a remote image: `eager` loads it right away, and `lazy` waits until it's near the screen. */
    loading?: "eager" | "lazy";
    /** Scales the image: `fit` keeps its proportions inside the frame, `fill` covers the frame, `stretch` fills it exactly, and `tile` repeats it. Defaults to `fit`. */
    fit?: "fit" | "fill" | "stretch" | "tile";
    /** How the image is cached. `default` uses the shared URL cache, which follows the server's caching headers. `memory` also keeps the decoded image in memory, so it shows right away when the same `src` appears again. `none` loads it every time. */
    cache?: "default" | "memory" | "none";
    /** Decodes the image so its longest side is at most this many points, at the screen's pixel density. Use it for large photos shown small, so a 6000 by 4000 pixel photo in a 120-point row takes the memory of a thumbnail. */
    downsample?: number;
    /** `template` draws the image in the foreground color, and `original` draws it as it is. */
    renderingmode?: "original" | "template";
    /** How smoothly the image is scaled: `none`, `low`, `medium`, or `high`. Use `high` for logos and other raster art drawn much smaller than its pixel size. */
    interpolation?: "none" | "low" | "medium" | "high";
    /** Runs once when the image has loaded and appears, and again only when `src` or another request attribute changes. */
    onload?: EventHandler<Event, ImageElement>;
    /** Runs once when the image can't be loaded, with the error `message`, and runs again only when the request changes. */
    onerror?: EventHandler<ErrorEvent, ImageElement>;
  };
  /** Underlined text. */
  ins: MarkupText;
  /** Monospaced text, for keys. */
  kbd: MarkupText;
  /** An item of a `ul` or `ol`. */
  li: MarkupBlock;
  /** Text with a yellow background. */
  mark: MarkupText;
  /** A numbered list. */
  ol: HTMLModifiers & {
    /** The number of the first item. Defaults to 1. */
    start?: number;
  };
  /** A paragraph. */
  p: MarkupBlock;
  /** Preformatted text, monospaced and kept as written, which scrolls sideways. */
  pre: MarkupBlock;
  /** Struck-through text. */
  s: MarkupText;
  /** Smaller text, such as fine print. */
  small: MarkupText;
  /** Text with no style of its own. */
  span: MarkupText;
  /** Bold text. */
  strong: MarkupText;
  /** Subscript text. */
  sub: MarkupText;
  /** Superscript text. */
  sup: MarkupText;
  /** A table of `tr` rows, or of `thead`, `tbody`, and `tfoot` sections. A `thead` has a divider below it. */
  table: HTMLModifiers;
  /** A section of a `table`. */
  tbody: Bare;
  /** A cell of a `tr`. */
  td: MarkupBlock;
  /** A section of a `table`. */
  tfoot: Bare;
  /** A header cell of a `tr`, in bold. */
  th: MarkupBlock;
  /** The header section of a `table`. */
  thead: Bare;
  /** A row of a `table`. */
  tr: Bare;
  /** Underlined text. */
  u: MarkupText;
  /** A bulleted list. */
  ul: HTMLModifiers;
  /** A vector graphic, drawn natively. Without `width` or `height`, it fills the width it's offered at the aspect ratio of its `viewBox`. */
  svg: Omit<HTMLModifiers, "width" | "height"> &
    SVGPresentation & {
      /** The coordinates of the drawing, such as `0 0 24 24`, which scale to fit the frame. */
      viewBox?: string;
      /** `none` stretches the drawing to the frame. Otherwise it keeps its aspect ratio, centered. */
      preserveAspectRatio?: "none" | "xMidYMid" | "xMidYMid meet";
      /** The width of the frame. In a nested `svg`, the width of its area in the outer drawing's coordinates, which defaults to 100%. */
      width?: SVGLength | `${number}%`;
      /** The height of the frame. In a nested `svg`, the height of its area in the outer drawing's coordinates, which defaults to 100%. */
      height?: SVGLength | `${number}%`;
      /** Where a `svg` nested in another `svg` starts, from the left of the outer drawing's coordinates, as a number or a percentage. The outermost `svg` ignores it. */
      x?: SVGLength | `${number}%`;
      /** Where a `svg` nested in another `svg` starts, from the top of the outer drawing's coordinates, as a number or a percentage. The outermost `svg` ignores it. */
      y?: SVGLength | `${number}%`;
      /** `visible` lets a nested `svg` draw outside its `x`, `y`, `width`, and `height`. By default it clips to them, as in a browser. */
      overflow?: "hidden" | "visible";
      /** Hides the drawing from VoiceOver. */
      "aria-hidden"?: boolean | "true" | "false";
      /** The label that VoiceOver reads for the drawing. Defaults to the text of its `title`. */
      "aria-label"?: string;
    };
  /** A group, which passes its presentation attributes down to its children. */
  g: SVGContent;
  /** A path from SVG path data. */
  path: SVGContent & {
    /** The path data. Every path command is supported, including arcs. */
    d: string;
  };
  /** A rectangle, with rounded corners when `rx` or `ry` is set. */
  rect: SVGContent & {
    /** The x coordinate. */
    x?: SVGNumber;
    /** The y coordinate. */
    y?: SVGNumber;
    /** The width. */
    width?: SVGNumber;
    /** The height. */
    height?: SVGNumber;
    /** The horizontal corner radius. Defaults to `ry`. */
    rx?: SVGNumber;
    /** The vertical corner radius. Defaults to `rx`. */
    ry?: SVGNumber;
  };
  /** A circle around `cx` and `cy`. */
  circle: SVGContent & {
    /** The x coordinate of the center. */
    cx?: SVGNumber;
    /** The y coordinate of the center. */
    cy?: SVGNumber;
    /** The radius. */
    r?: SVGNumber;
  };
  /** An ellipse around `cx` and `cy`. */
  ellipse: SVGContent & {
    /** The x coordinate of the center. */
    cx?: SVGNumber;
    /** The y coordinate of the center. */
    cy?: SVGNumber;
    /** The horizontal radius. */
    rx?: SVGNumber;
    /** The vertical radius. */
    ry?: SVGNumber;
  };
  /** A line from `x1`, `y1` to `x2`, `y2`. */
  line: SVGContent & {
    /** The x coordinate of the start. */
    x1?: SVGNumber;
    /** The y coordinate of the start. */
    y1?: SVGNumber;
    /** The x coordinate of the end. */
    x2?: SVGNumber;
    /** The y coordinate of the end. */
    y2?: SVGNumber;
  };
  /** Connected lines through `points`, such as `0,0 10,5 20,0`. */
  polyline: SVGContent & { points: string };
  /** A closed shape through `points`. */
  polygon: SVGContent & { points: string };
  /** Text at `x` and `y`, moved by `dx` and `dy`. */
  text: SVGContent & {
    /** The x coordinate. */
    x?: number | string;
    /** The y coordinate. */
    y?: number | string;
    /** Moves the text right, in points or `em`. */
    dx?: SVGLength;
    /** Moves the text down, in points or `em`. */
    dy?: SVGLength;
  };
  /** Text inside a `text`, which draws in the style of its `text`. */
  tspan: Bare;
  /** The label that VoiceOver reads for the `svg` it's in. */
  title: Bare;
}

type BoundName<Attributes> = keyof Attributes extends infer Key
  ? Key extends `bind:${infer Name}`
    ? Name
    : never
  : never;
type Bindable<Attributes> = Attributes extends unknown
  ? [BoundName<Attributes>] extends [never]
    ? Attributes
    : Omit<Attributes, BoundName<Attributes>> & {
        [Name in BoundName<Attributes>]?:
          | (Name extends keyof Attributes ? Attributes[Name] : never)
          | Attributes[`bind:${Name}` & keyof Attributes];
      }
  : never;

type Directives<Attributes> = Attributes extends unknown
  ? {
      [
        Name in keyof Attributes & string as Name extends `on${infer Event}`
          ? `on:${Event}`
          : never
      ]?: Attributes[Name];
    }
  : never;

type ElementHandle<Key> = Key extends keyof HTMLElementTagNameMap
  ? HTMLElementTagNameMap[Key]
  : Key extends keyof SVGElementTagNameMap
    ? SVGElementTagNameMap[Key]
    : HTMLElement;

type ElementName<Elements, Key> = string extends Key
  ? Key
  : Key extends keyof Elements
    ? Key
    : keyof Elements;
type ElementAttributes<Elements, Key> = string extends Key
  ? Modifiers & Record<string, unknown>
  : Key extends keyof Elements
    ? Bindable<Elements[Key]> & Directives<Elements[Key]>
    : never;

type SvelteSpecialElements = {
  [
    Name in keyof SvelteHTMLElements as Name extends `svelte:${string}`
      ? Name
      : never
  ]: SvelteHTMLElements[Name];
};

declare global {
  interface RequestInit {
    /** Fails the request with a `timedOut` error when no data arrives for this many milliseconds. Without it, a request waits as long as the server takes. */
    timeout?: number;
  }

  /** The element types that `svelte-check` uses when `tsconfig.json` sets `svelteOptions.namespace` to `svelteNative`: the native elements, the HTML and SVG subset that the host draws, and Svelte's own elements. */
  namespace svelteNative {
    interface IntrinsicElements
      extends NativeElements, MarkupElements, SvelteSpecialElements {}
    function mapElementTag(tag: string): never;
    function createElement<
      Elements extends IntrinsicElements,
      Key extends keyof Elements | string,
    >(
      element: ElementName<Elements, Key> | undefined | null,
      attributes: ElementAttributes<Elements, Key>,
    ): ElementHandle<Key>;
    function createElement<
      Elements extends IntrinsicElements,
      Key extends keyof Elements | string,
      Enhancers,
    >(
      element: ElementName<Elements, Key> | undefined | null,
      enhancers: Enhancers,
      attributes: ElementAttributes<Elements, Key> & Enhancers,
    ): ElementHandle<Key>;
  }
}

declare module "svelte/elements" {
  interface SvelteHTMLElements extends NativeElements {}
}

---
title: Value types
---

The attribute types on the other reference pages refer to these types from `src/elements.ts`.

## `AlignmentGuide`

Sets where an alignment falls on an element.

```ts
type AlignmentGuide = {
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
```

## `AnimationOptions`

An animation: a curve name, or an object that sets the curve and its timing. `true` uses the default curve, and `false` turns the animation off.

```ts
type AnimationOptions =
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
```

## `AriaBoolean`

```ts
type AriaBoolean = boolean | "true" | "false";
```

## `AriaRole`

```ts
type AriaRole =
  | "button"
  | "checkbox"
  | "heading"
  | "img"
  | "link"
  | "searchbox"
  | "slider"
  | "switch"
  | "group";
```

## `BarVisibility`

```ts
type BarVisibility = boolean | "automatic" | "visible" | "hidden";
```

## `BlendMode`

```ts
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
```

## `BoxShadowLayer`

One layer of a `boxshadow`. Lengths are in points.

```ts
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
```

## `ButtonFeedback`

```ts
type ButtonFeedback = Omit<Modifiers, "pressed" | "hovered">;
```

## `CheckControlElement`

A checkbox or radio button as an event's `currentTarget`.

```ts
type CheckControlElement = ControlElement & {
  /** The control's `value`, which defaults to `on`. */
  readonly value: string;
  /** Whether the control is checked. */
  readonly checked: boolean;
};
```

## `ClipShape`

```ts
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
```

## `Color`

A color: a SwiftUI or UIKit system color name, a CSS named color, `transparent`, a hex color, or a CSS color function.

```ts
type Color =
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
```

## `ColumnWidth`

```ts
type ColumnWidth = number | { min?: number; ideal?: number; max?: number };
```

## `ContainerAxes`

```ts
type ContainerAxes = "horizontal" | "vertical" | "both";
```

## `ControlElement`

A form control as an event's `currentTarget`.

```ts
type ControlElement = EventElement & {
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
  /** The files picked in a file input, which is `null` for every other kind of control. */
  readonly files: FileList | null;
  /** Returns whether the control's value passes its constraints. */
  checkValidity(): boolean;
};
```

## `CSSColorName`

A CSS named color. Where a CSS name is also a SwiftUI color name, such as `red` or `gray`, it means the SwiftUI color.

```ts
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
```

## `Curve`

```ts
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
```

## `CustomAlignment`

The name of a custom alignment, which starts with two dashes, such as `--value`. Set it as a stack's `alignment`, and the children line up where their `ios:alignment-guide` puts it. A child without a guide lines up its leading or top edge. An app can use up to 16 custom names.

```ts
type CustomAlignment = `--${string}`;
```

## `DetailHandler`

A handler for a native event receives a `CustomEvent` whose `detail` holds the event's value, such as the new selection, whose `target` is the element the event came from, and whose `currentTarget` is the element the handler is on. The event doesn't bubble on iOS or on the web, so an element around it sees the event only with a capture listener. On the web, the DOM events that fire inside an `sn-` element, such as the click on a `sn-link` or the input in a `sn-search` field, still bubble like any DOM event, with no `detail`.

```ts
type DetailHandler<Detail = null, Result = void> = (
  event: CustomEvent<Detail> & {
    readonly currentTarget: EventElement;
    readonly target: EventElement;
  },
) => Result;
```

## `DetailsElement`

A `details` as an event's `currentTarget`.

```ts
type DetailsElement = EventElement & {
  /** Whether the details are expanded. */
  readonly open: boolean;
};
```

## `Detent`

A height a presentation can rest at: `medium`, `large`, `{ fraction }` for a fraction of the screen such as `{ fraction: 0.25 }`, or `{ points }` for a fixed height such as `{ points: 300 }`. _iOS-specific._

```ts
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
```

## `DialogElement`

A `dialog` as an event's `currentTarget`.

```ts
type DialogElement = EventElement & {
  /** Whether the dialog is presented. */
  readonly open: boolean;
  /** Returns the value passed to the last `close()` call, or an empty string. */
  readonly returnValue: string;
};
```

## `DynamicTypeSize`

```ts
type DynamicTypeSize =
  | "xSmall"
  | "small"
  | "medium"
  | "large"
  | "xLarge"
  | "xxLarge"
  | "xxxLarge"
  | "accessibility1"
  | "accessibility2"
  | "accessibility3"
  | "accessibility4"
  | "accessibility5";
```

## `Edge`

```ts
type Edge = "top" | "bottom" | "leading" | "trailing";
```

## `EdgeSet`

```ts
type EdgeSet = Edge | "all" | "horizontal" | "vertical";
```

## `EventElement`

The element a DOM event runs on, as the event's `target` and `currentTarget`, which has the properties of the DOM element that Svelte Native keeps.

```ts
type EventElement = {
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
  /** Returns the element's frame in window coordinates, or, for a span inside a `p`, the span's bounds from the latest tap or hover on it. */
  getBoundingClientRect(): DOMRect;
  /** Returns one frame per line for a span inside a `p`, in window coordinates, so a span that wraps onto two lines gets two. On any other element, it returns a list with the element's one frame. */
  getClientRects(): ArrayLike<DOMRect>;
  /** Gives the rest of the current touch to this element: the scroll views around it can no longer take the touch over, and the touch no longer counts as a tap on this element or on the elements around it. The `longpress` attachment calls it when the user has held the element long enough. */
  setPointerCapture(pointerId: number): void;
};
```

## `EventHandler`

A handler on an HTML element, which receives a DOM event whose `currentTarget` is the element the handler is on and whose `target` is the element where the event started. Click, input, change, submit, reset, focusin, and focusout events bubble to the elements around it.

```ts
type EventHandler<E extends Event = Event, Target = EventElement> = (
  event: E & { readonly currentTarget: Target; readonly target: EventElement },
) => void;
```

## `FieldVariant`

```ts
type FieldVariant = "automatic" | "plain" | "roundedBorder";
```

## `FileControlElement`

A file input as an event's `currentTarget`.

```ts
type FileControlElement = ControlElement & {
  /** The picked files, as `File` objects that read their bytes only when you call `text()`, `arrayBuffer()`, `bytes()`, or `stream()`. */
  readonly files: FileList;
  /** The first file's name after `C:\\fakepath\\`, as browsers report it, or an empty string when there is no file. */
  readonly value: string;
  /** Opens the picker, as tapping the input does. */
  showPicker(): void;
};
```

## `Font`

An Apple text style, which scales with Dynamic Type. _iOS-specific._

```ts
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
```

## `FormElement`

A `form` as an event's `currentTarget`.

```ts
type FormElement = EventElement & {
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
```

## `FrameElement`

An `iframe` as an event's `currentTarget`.

```ts
type FrameElement = EventElement & {
  /** The `src` attribute. */
  readonly src: string;
  /** The `title` and `URL` of the page that loaded last, which is `null` before one loads. */
  readonly contentDocument: {
    readonly title: string;
    readonly URL: string;
  } | null;
};
```

## `GestureEvent`

A pinch or two-finger rotation, as WebKit reports it in its gesture events.

```ts
type GestureEvent = UIEvent & {
  /** The distance between the fingers relative to the start of the gesture, starting at 1. */
  readonly scale: number;
  /** The rotation in degrees since the gesture started, clockwise. */
  readonly rotation: number;
};
```

## `GradientStop`

```ts
type GradientStop =
  | Color
  | {
      /** The color of the stop. */
      color: Color;
      /** The position of the stop along the gradient, from 0 to 1. */
      location: number;
    };
```

## `HorizontalAlignment`

```ts
type HorizontalAlignment =
  | "leading"
  | "center"
  | "trailing"
  | "listRowSeparatorLeading"
  | "listRowSeparatorTrailing"
  | CustomAlignment;
```

## `ImageElement`

An `img` as an event's `currentTarget`.

```ts
type ImageElement = EventElement & {
  /** The `src` attribute. */
  readonly src: string;
  /** The `alt` attribute. */
  readonly alt: string;
};
```

## `Inset`

```ts
type Inset = number | boolean;
```

## `Insets`

```ts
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
```

## `Keyframe`

One keyframe of a track: the `value` to reach, how many milliseconds it takes (`duration`), and its `curve`. `cubic`, the default, moves smoothly through the keyframes, `linear` moves at a constant speed, `spring` springs toward the value, and `move` jumps to it.

```ts
type Keyframe = {
  value: number;
  duration: number;
  curve?: "linear" | "cubic" | "spring" | "move";
};
```

## `KeyName`

```ts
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
```

## `LayerAlignment`

```ts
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
```

## `Length`

```ts
type Length = number | "infinity";
```

## `Margin`

```ts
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
```

## `MarginEdge`

```ts
type MarginEdge = number | "auto";
```

## `MaskLayer`

One layer of a `mask`.

```ts
type MaskLayer =
  | {
      /** The stops of a linear gradient. */
      linear: Array<MaskStop>;
      /** The direction in degrees, as in CSS: 0 points up and 90 points to the trailing edge. Defaults to 180. */
      angle?: number;
    }
  | {
      /** The stops of a radial gradient. */
      radial: Array<MaskStop>;
      /** The shape of the gradient: `ellipse` (the default) or `circle`. */
      shape?: "ellipse" | "circle";
      /** How far the gradient reaches, as in CSS: `farthest-corner` (the default), `closest-corner`, `farthest-side`, or `closest-side`. */
      size?:
        | "farthest-corner"
        | "closest-corner"
        | "farthest-side"
        | "closest-side";
      /** The center as `[x, y]`, where `[0, 0]` is the top-leading corner and `[1, 1]` is the bottom-trailing corner. Defaults to `[0.5, 0.5]`. */
      center?: [number, number];
    };
```

## `MaskStop`

One stop of a `mask` gradient. Only the color's opacity matters.

```ts
type MaskStop = {
  /** The color of the stop. */
  color: Color;
  /** The position of the stop along the gradient, from 0 to 1. */
  location?: number;
  /** The position of the stop along the gradient in points, used when `location` is missing. */
  offset?: number;
};
```

## `NamedColor`

```ts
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
```

## `NativeTrait`

```ts
type NativeTrait =
  | "staticText"
  | "summaryElement"
  | "updatesFrequently"
  | "playsSound"
  | "startsMediaSession"
  | "keyboardKey"
  | "allowsDirectInteraction"
  | "causesPageTurn";
```

## `NavigationTransition`

```ts
type NavigationTransition = {
  /** The `matchedtransitionsource` ID of the element to zoom from. */
  zoom: string | number;
};
```

## `NumberControlElement`

A number field or slider as an event's `currentTarget`.

```ts
type NumberControlElement = ControlElement & {
  /** The number as text, which is an empty string if there is none. */
  readonly value: string;
  /** The number, which is `NaN` when the field is empty. */
  readonly valueAsNumber: number;
};
```

## `NumberFormat`

```ts
type NumberFormat = Pick<
  Intl.NumberFormatOptions,
  "currency" | "minimumFractionDigits" | "maximumFractionDigits"
> & { style?: "decimal" | "percent" | "currency" };
```

## `PhaseStep`

One step of `phases`: the effects at that step, and the `animation` curve that leads into it.

```ts
type PhaseStep = SequenceEffects & { animation?: AnimationOptions };
```

## `Point`

```ts
type Point = { x?: number; y?: number };
```

## `RedactionReason`

```ts
type RedactionReason = "placeholder" | "privacy" | "invalidated";
```

## `RowMove`

The rows that moved in an `onmove` call: the positions they came from, and the position they moved to.

```ts
type RowMove = {
  /** The positions of the rows that moved, counted before the move. */
  from: Array<number>;
  /** The position the rows moved to, counted before the move. */
  to: number;
};
```

## `SafeAreaIgnoring`

```ts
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
```

## `ScrollGeometry`

The scroll position and sizes that `onscroll` receives, in points.

```ts
type ScrollGeometry = {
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
```

## `ScrollPhaseValue`

The payload of `onsnscrollphase`: the scroll phase the content is in now.

```ts
type ScrollPhaseValue = {
  /** The phase: `idle`, `tracking`, `interacting`, `decelerating`, or `animating`. */
  phase: "idle" | "tracking" | "interacting" | "decelerating" | "animating";
  /** The scroll's velocity in points per second, when SwiftUI reports one. */
  velocity?: { x: number; y: number };
};
```

## `ScrollRange`

```ts
type ScrollRange = [number, number] | [number, number, number];
```

## `SearchScope`

A scope button for an `sn-search` field: a string, or an object with a `value` and an optional `title`.

```ts
type SearchScope =
  | string
  | {
      /** The value that `scope` and `onscopechange` use for this scope. */
      value: string;
      /** The text shown on the scope button. Defaults to `value`. */
      title?: string;
    };
```

## `SearchToken`

A token in an `sn-search` field: a plain string, or an object with a `label`, and optionally an `id` and `symbol`.

```ts
type SearchToken =
  | string
  | {
      /** A unique identifier for the token. */
      id?: string | number;
      /** The text shown on the token. */
      label: string;
      /** The icon shown on the token, as an icon name such as `sf:tag` or `lucide:tag`. @platform ios */
      icon?: IconName;
    };
```

## `SelectElement`

A `select` as an event's `currentTarget`.

```ts
type SelectElement = ControlElement & {
  /** The `value` of the selected option, or of the first one when `multiple` is set, or an empty string. */
  readonly value: string | number;
  /** The selected options in order. */
  readonly selectedOptions: ReadonlyArray<{ readonly value: string | number }>;
};
```

## `SensoryFeedback`

```ts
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
```

## `SequenceEffects`

The effects that `phases` and `keyframes` animate. They apply on top of the element's own modifiers.

```ts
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
```

## `ShaderArgument`

```ts
type ShaderArgument =
  | number
  | [number, number]
  | [number, number, number]
  | [number, number, number, number]
  | "time"
  | "bounds"
  | { color: Color }
  | { floats: Array<number> };
```

## `ShapeStyle`

A fill or foreground style: a color, a hierarchical style, a material, a color's gradient, or a gradient object.

```ts
type ShapeStyle =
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
```

## `Size`

A width and height in points.

```ts
type Size = {
  /** The width in points. */
  width: number;
  /** The height in points. */
  height: number;
};
```

## `SplitColumn`

```ts
type SplitColumn = "sidebar" | "content" | "detail";
```

## `SplitVisibility`

```ts
type SplitVisibility = "automatic" | "all" | "doubleColumn" | "detailOnly";
```

## `SVGLength`

```ts
type SVGLength = SVGNumber | `${number}px` | `${number}em`;
```

## `SVGNumber`

```ts
type SVGNumber = number | `${number}`;
```

## `SVGPaint`

SVG paint: a color, `currentColor` for the element's foreground color, or `none`.

```ts
type SVGPaint = Color | "none" | "currentColor";
```

## `SymbolVariant`

```ts
type SymbolVariant = "fill" | "slash" | "circle" | "square" | "rectangle";
```

## `SystemColor`

A system color, named as in UIKit, that adapts to light and dark mode and to Increase Contrast. _iOS-specific._

```ts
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
```

## `TableSort`

The column an `sn-table` is sorted by: the column's `id`, or its position when it has none, and the direction.

```ts
type TableSort = {
  /** The column's `id`, or its position counting from 0. */
  column: string | number;
  /** `forward` for ascending order, or `reverse` for descending. */
  order: "forward" | "reverse";
};
```

## `TextControlElement`

A text field or `textarea` as an event's `currentTarget`.

```ts
type TextControlElement = ControlElement & {
  /** The text in the field. */
  readonly value: string;
  /** The position where the selection starts, which is `null` for a password field. */
  readonly selectionStart: number | null;
  /** The position where the selection ends, which is `null` for a password field. */
  readonly selectionEnd: number | null;
};
```

## `TextRange`

A range of text in a field, as `start` and `end` offsets into its value, counted the way JavaScript string indices count. When they're equal, the range is the insertion point.

```ts
type TextRange = {
  /** The offset where the range starts. */
  start: number;
  /** The offset where the range ends, after the last selected character. */
  end: number;
};
```

## `Tip`

A TipKit tip that `ios:tip` and `ios:popover-tip` show.

```ts
type Tip = {
  /** Identifies the tip. TipKit remembers by this `id` that the user closed the tip, and doesn't show it again. */
  id: string;
  /** The title of the tip. */
  title: string;
  /** A sentence or two under the title. */
  message?: string;
  /** The icon shown beside the tip, as an icon name such as `sf:star`. */
  icon?: IconName;
  /** Buttons at the bottom of the tip. Each one runs `ontipaction` with its `id`, or with its `title` when it has no `id`. */
  actions?: Array<{ id?: string; title: string }>;
  /** The edge the tip's arrow points from: `top`, `bottom`, `leading`, or `trailing`. An `ios:popover-tip` points from the top by default, and an `ios:tip` shows an arrow only when `edge` is set. */
  edge?: "top" | "bottom" | "leading" | "trailing";
  /** Set to `true` once the user does what the tip suggests. TipKit then hides the tip for good. */
  invalidated?: boolean;
};
```

## `ToolbarPlacement`

```ts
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
```

## `Transition`

A transition: one part, or an array of parts that play together.

```ts
type Transition = TransitionPart | Array<TransitionPart>;
```

## `TransitionPart`

One part of a transition: a name, or a move or push from an edge.

```ts
type TransitionPart =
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
```

## `UnitPointName`

```ts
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
```

## `ValueControlElement`

A date, time, or color picker as an event's `currentTarget`.

```ts
type ValueControlElement<Value> = ControlElement & {
  /** The picked value. */
  readonly value: Value;
};
```

## `VerticalAlignment`

```ts
type VerticalAlignment =
  | "top"
  | "center"
  | "bottom"
  | "firstTextBaseline"
  | "lastTextBaseline"
  | CustomAlignment;
```

## `Weight`

```ts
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
```

# Elements

The [element reference](reference.md) lists every element and the modifiers that all elements take, with the type of each attribute and an example. This page covers how the elements behave, including the details that don't fit in a table and the features that several elements share.

A few details:

- **Events.** Handlers for gestures and for the events of native elements, such as `onresize`, `onscroll`, or the `onselectionchange` of an `sn-list`, receive a `CustomEvent` (these events don't bubble), and its `detail` holds the value the handler receives, as in `onscroll={({ detail }) => (last = detail)}`. Handlers on HTML elements, such as `onclick` on a `button` or `oninput` on an `input`, receive DOM events, the same as they would in a browser.
- **Buttons.** `variant` is `automatic`, `borderless` (the default), `plain`, `bordered`, `prominent`, `glass`, or `glassProminent`. The two glass styles need iOS 26 and fall back to `bordered` and `prominent` on earlier versions. On a `borderless` or `plain` button, and on any button with pressed or hovered styles, `padding`, `background`, and the frame apply inside the button, so the whole padded area responds to taps, as padding on a `<button>` does on the web. On bordered, prominent, and glass buttons, they apply around the button, as SwiftUI's modifiers do. With `variant="automatic"`, a button in a list makes its whole row tappable. `role` is `destructive` or `cancel`, or on iOS 26, `confirm` or `close`. `bordershape` is `capsule`, `circle`, `roundedRectangle`, or a corner radius in points, and applies to bordered and glass buttons. With `repeat`, holding the button down fires `onclick` again and again, as a stepper does. A `button` inside a `form` submits it by default, unless you set `type="reset"` to reset the form or `type="button"` to do neither.
- **Toggles.** A checkbox is a toggle, and `<input type="checkbox">` draws a switch when you set `switch` (inside a `form` it's already a switch). Put its text in a `label` to give the toggle a title, as in Settings.
- **Hiding control labels.** `labelshidden` hides the built-in labels of the pickers, sliders, steppers, and date pickers inside an element, like SwiftUI's `labelsHidden`, so a layout can show its own `p` next to the control: `<hstack><p>Wi-Fi</p><div class="flex-1"></div><input type="checkbox" labelshidden checked={wifi} /></hstack>`. Keep the text inside the control anyway, because VoiceOver still reads it, and set `labelshidden={false}` on an element inside to show its labels again.
- **Stacks.** `alignment` takes any of SwiftUI's alignment guides, and on a `vstack` that's `leading`, `center`, `trailing`, `listRowSeparatorLeading`, or `listRowSeparatorTrailing`. On an `hstack` it's `top`, `center`, `bottom`, `firstTextBaseline`, or `lastTextBaseline`, which lines up text of different sizes. A `zstack` takes a corner or edge such as `topLeading`, or a baseline alignment such as `leadingFirstTextBaseline`, and a `spacer` with `minlength` never shrinks below that many points.
- **Custom alignments.** To line up views in different stacks, such as the values in a column of label and value rows, give the outer stack a custom `alignment` whose name starts with two dashes, such as `--value`, and set `alignmentguide` on each view that should line up, like a custom `AlignmentID` in SwiftUI: `<vstack alignment="--value"><hstack><p>Name</p><p alignmentguide={{ id: "--value", at: "leading" }}>Ada</p></hstack>…</vstack>`. `at` is an edge or the center, or a number of points from the view's leading or top edge. A view without a guide lines up its leading or top edge. `alignmentguide` can also move a built-in alignment: in a `vstack` with `alignment="leading"`, `{ id: "leading", at: -16 }` indents a view by 16 points. To set up to four guides on each axis, pass an array.
- **Text.** `lines` caps the number of lines, and `truncation` picks where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`. `minscale` lets the text shrink to that fraction of its size before it truncates, and `align` sets the alignment of wrapped text: `leading`, `center`, or `trailing`. `linespacing` adds points of space between lines, `tracking` adjusts the space between letters, and `selectable` lets the user select and copy the text.
- **Whitespace.** On the web, the browser collapses the line breaks and indentation inside text, and Svelte leaves that work to it, so `p` does the same: every run of spaces, tabs, and line breaks becomes one space, and spaces at the start and end are dropped. This way, text that a formatter wraps across lines still reads as one line. Set `whitespace="pre-line"` to keep line breaks, which you'll want for text that users type, or `whitespace="pre"` to keep every space.
- **Fonts.** `font` picks a text style that follows Dynamic Type, such as `headline` or `caption`. `size` sets a fixed size in points instead, like `.system(size:)`, so it doesn't follow Dynamic Type. Use one or the other: on an element with both and no `fontname`, `size` wins, and development builds print a warning. `design` is `rounded`, `serif`, or `monospaced`, and `weight` goes from `ultraLight` to `black`. These work on any element and apply to all the text inside it.
- **Grids.** A `div` with the `grid` class lays out its children on a CSS grid, with `grid-cols-*`, `grid-rows-*`, `gap-*`, spans such as `col-span-2`, and alignment such as `justify-items-start`, as [Tailwind](tailwind.md) describes, and `grid-cols-[auto_auto]` gives a table whose columns line up across rows.
- A `div` keeps its children when its classes change, so `class={wide ? "flex" : "flex flex-col"}` moves the same children from a column into a row, where they keep their state and slide into their new places inside `withAnimation`. To switch layouts by the space a `div` gets, use [container queries](tailwind.md#container-queries).
- **Two-part layouts.** An `ios:arrangement` lays out a `primary` and a `secondary` child for the space it gets, like SwiftUI's `ArrangementView` (iOS 27.1 and later). With `variant` at its default of `split`, the parts sit side by side when there's room (on the open iPhone Duo, for example) and stack one above the other on a narrow screen. `overlay` layers the primary part over the secondary one, like player controls over a video, and moves them side by side when there's room, and `axes` limits the split to `horizontal` or `vertical`. On a part, `ratio` sets its share of the split, `fixedsize` keeps it at its ideal size, `splitsize` sets its limits in points, `layoutpriority` sets which part gets sized first, and `overlayedge` sets the edge it moves to when an overlay splits. Each part's `onarrangementchange` receives `{ zindex, axis }`: `axis` is `horizontal`, `vertical`, or `null` when the parts overlap, and `zindex` is the part's layer in an overlay, with the front part at `1`. The library measures where the parts land to find `axis`, because SwiftUI's own `splitArrangementAxis` stays empty inside an `sn-stack`. Before iOS 27.1, and on Mac Catalyst, macOS, and visionOS, the parts sit in a stack that follows the size class, or in a `zstack` for `overlay`. Keep it out of an `sn-list`, a `div` whose overflow scrolls, or a `form`, and don't put an `sn-stack`, `sn-split`, or `sn-tabs` inside it; SwiftUI doesn't support either, and development builds warn about both.

  ```svelte
  <ios:arrangement>
    <primary
      ratio={0.6}
      onarrangementchange={({ detail }) =>
        (compact = detail.axis === "vertical")}
    >
      <Player {compact} />
    </primary>
    <secondary>
      <Lyrics />
    </secondary>
  </ios:arrangement>
  ```

- **Groups.** A `group` applies its modifiers to each child without adding a container, and an `sn-control-group` joins buttons into one control. A `fieldset` draws its children in a box outside a `form`, with its `legend` as the title, and inside a `form` it draws a section of the grouped form instead; its `disabled` attribute turns off every control in it. A `details` shows its children when the user expands it, with its `summary` child as the title. Its `open` attribute, its `ontoggle` event, and `bind:open` work like a toggle's `checked` and `onchange`. Inside an `sn-list`, a `details` works as an outline row, described under [Outlines](#outlines).
- **Layout and effects.** `offset` and `position` take `{ x, y }` in points, and `offset` moves the element without changing the layout around it, and `position` places the element's center in its parent's coordinate space. `rotation` turns the element by a number of degrees around `rotationanchor`, and `scale` takes a number, or `{ x, y }` to scale each axis, around `scaleanchor`, and both anchors take a unit point such as `center` or `topLeading`. `clipshape` and `contentshape` take `rectangle`, `circle`, `capsule`, `ellipse`, a corner radius, an object with a radius for each corner (`topLeading`, `topTrailing`, `bottomLeading`, and `bottomTrailing`), or an SVG path as `{ d, viewBox }`. `clipped` cuts the element's content off at its frame, such as a child scaled past the element's edges. `border` takes a color or `{ color, width }`, and `shadow` takes a blur radius, or `{ color, radius, x, y }` with a radius of 4 points unless you set one. `boxshadow` draws CSS box shadows: one layer, or a list of layers with the first on top, each as `{ color, x, y, blur, spread, inset }`. A box shadow follows the element's shape, which is its `clipshape`, or a rectangle with the corners that `radius` sets, while `shadow` follows the element's content, such as the outline of text or a symbol. `blur` and `spread` work as they do in CSS, and a layer with `inset: true` is drawn inside the shape, above the background and below the content, and a `maskview` child masks the element with its content. `ignoressafearea` is `true` for every edge, `keyboard` or `container` for only that region, an edge such as `top`, an array of edges, or `{ regions, edges }`. A `safeareainset` child, which also takes `alignment` and `spacing`, pins its content to one `edge` of the element (`bottom` unless you set it) and insets the rest of the element's content to make room, which suits a bar under a scroll view. A `safeareabar` child works like a `safeareainset`, with the same `edge`, `alignment`, and `spacing`, and on iOS 26 and later the scroll view under it gets the scroll edge effect, which fades out the content that scrolls under the bar, while earlier iOS versions draw it as an inset. `backgroundextensioneffect` extends an element into the safe area around it, such as under the navigation bar, with a mirrored, blurred copy of the element, and it only has an effect on iOS 26 and later.
- **Gestures.** `onclick` runs when the user taps the element, and gives you the tap's position in the element's own coordinates in `offsetX` and `offsetY`, and `tapcount` sets how many taps it takes, such as `2` for a double tap. The click bubbles up to the elements around it, except for an element with its own `onclick`, which runs only when its own tap wins under the `gesture` attribute described below. An element with `onpointerdown` or `onpointerup` follows a touch, as on the web, where `pointerdown` fires as soon as a finger touches the element, `pointermove` fires as the finger moves, and `pointerup` fires when it lifts, and each reports the position in `offsetX` and `offsetY`, so that the distance moved is the current position minus the one from `pointerdown`, and when a scroll view around the element takes over the touch, `pointercancel` fires in place of `pointerup`. `ongesturestart`, `ongesturechange`, and `ongestureend` follow a pinch or a two-finger rotation, as in Safari on iOS, and each event has `scale` (the distance between the fingers relative to where they started) and `rotation` in degrees, and because one two-finger gesture reports both, a pinch usually reports some rotation too. Drags, pinches, and rotations are recognized alongside the element's other gestures, so a card can follow a drag while it scales, with each one's velocity per second. To move, scale, or rotate an element with its own gesture, put the handlers on a container that stays still and the `offset`, `scale`, or `rotation` on an element inside it. Otherwise, the gesture measures the fingers against an element that is already changing under them. The `gesture` attribute controls what happens when this element and an element inside it both receive the same touch. With `{ priority: "normal" }` the element inside wins, with `"high"` this element wins, and with `"simultaneous"` both get it. Taps are `normal` by default, and drags, pinches, and rotations are `simultaneous`. For a long press, attach `longpress` from `@sveltenative/swiftui/gestures`, as in `<p {@attach longpress(() => (held = true), { duration: 800 })}>`, and the attachment works the same way on the web. Its handler runs with the latest `PointerEvent` once the finger has stayed within 10 points of where it touched down for `duration` milliseconds (500 by default), and a scroll view around the element still scrolls if the finger moves before then. When the press completes, the element captures the pointer, so the touch doesn't also count as a click, and the scroll views around the element no longer take over when the finger moves, and the element's `onpointermove` can then drag it once the user picks it up.
- **Visibility.** To find out when an element scrolls into or out of view, observe it with an `IntersectionObserver` in an attachment, the same way as on the web. The host measures the element against the nearest scrolling `div` or `sn-list` around it, grown by the observer's `rootMargin`, and reports each threshold the element crosses. The observer ignores its `root` option in every case, and an element with no scrolling container around it counts as fully visible while it's on screen. If you want to run work for as long as an element exists, such as a request, use an attachment that creates an `AbortController` and aborts it in its cleanup. Svelte runs the attachment when it creates the element and again whenever a value it reads changes, and it runs the cleanup before each rerun and when the element goes away.
- **Haptics and environment overrides.** `sensoryfeedback` takes `success`, `warning`, `error`, `selection`, `increase`, `decrease`, `start`, `stop`, `alignment`, `levelChange`, or `impact`, or an object such as `{ weight: "light", intensity: 0.5 }` or `{ flexibility: "soft" }` for an impact. SwiftUI plays it each time `feedbacktrigger` changes, so pass the value whose change the user should feel. `colorscheme` forces light or dark mode on the element and everything inside it. `preferredcolorscheme` requests that the window, sheet, or popover that contains the element use that mode. `dynamictypesize` pins text to one Dynamic Type size, such as `xLarge`, or keeps it within `{ min, max }`. `scrolldismisseskeyboard` on a `div` whose overflow scrolls, an `sn-list`, or a `form` sets whether scrolling hides the keyboard: `immediately`, `interactively`, `never`, or `automatic`; for buttons above the keyboard, use an `sn-toolbar` with `placement="keyboard"`.
- **Placeholders and privacy.** `redacted` draws the text and images inside an element as gray shapes, like SwiftUI's `redacted(reason:)`, so a list can show a loading skeleton with the same layout as the real rows: `redacted={loading ? "placeholder" : false}`. SwiftUI draws plain shapes without a shimmer, and `unredacted` keeps one element visible inside, such as a "Loading" label. `privacysensitive` marks private data, such as a card number, and only `redacted="privacy"` hides it, so use that on a screen that shouldn't show private details, while a `placeholder` redaction leaves private elements visible. `redacted` takes `placeholder` (or a bare attribute), `privacy`, `invalidated`, or a list of them.
- **Liquid Glass.** On iOS 26 and later, `glasseffect` draws Liquid Glass behind the element, in a capsule unless you pick a shape. Write it as a bare attribute for regular glass, as `clear` or `identity`, or as an object: `{ variant, tint, interactive, shape }`, where `shape` takes the same values as `clipshape`, and earlier iOS versions draw the element without glass. Put elements with glass inside an `ios:glass-effect` so that SwiftUI renders them together and blends shapes that are closer than its `spacing`. Wrap them in one stack inside the container, because the container doesn't lay out its children. Inside a container, elements with the same `glassunion` share one glass shape, and `glassid` lets a shape morph into another one as elements appear and disappear.
- **Scrolling.** A `div` scrolls its children when its classes or `style` set `overflow` to `auto` or `scroll`: `overflow-y-auto` scrolls vertically, `overflow-x-auto` horizontally, and `overflow-auto` both ways. The box's size, border, background, and margin belong to the scroll container, and its padding and the flex or grid layout of its children belong to the content that scrolls, so `<div class="flex flex-col gap-2 overflow-y-auto p-4">` scrolls a padded column. In a flex column, give it `flex-1` to fill the space that's left. When its parent isn't a CSS box, a `div` that scrolls vertically fills the height it's offered unless it has a height or a maximum height. Set `snap="paging"` to stop on each screen-sized page, or `snap="view"` to stop at the start of each of its children, or of the children of the one stack inside it, like a carousel. `indicators={false}` hides the scroll bars, `bounce="basedOnSize"` only bounces when the content is larger than the view, and `anchor="bottom"` starts at the bottom, as a chat does. A scrolling `div` and an `sn-list` both send `onscroll` with `{ x, y, width, height, contentWidth, contentHeight }`: the scroll offset from the top leading corner, the visible size, and the size of the content, all in points. `onscroll` runs at most 30 times a second, and always once more for the position where the scroll stops. Such a handler suits work like showing a header after the first screen. To change how an element looks as it scrolls, use `scrolltransition` or `parallax`, which run in Swift on every frame. To load more rows as they come into view, use an `IntersectionObserver`, and to scroll from code, use the [element handle](#element-handles-and-focus) that `bind:this` gives you.
- **Lazy scrolling.** A `div` that scrolls on one axis creates its children only as they scroll into view, as SwiftUI's `LazyVStack` and `LazyHStack` do, when they come from an `{#each}` over a list the build can't count, or over more than 20 items; set `lazy` to make a shorter list lazy, or `lazy={false}` to build every child up front. A lazy `div` stacks its children along the axis it scrolls, with its `gap` between them and its padding around them, and `items-center` or `items-end` aligns them across that axis, which they otherwise fill. It ignores `justify-*`, `flex-wrap`, its children's margins, and container variants such as `@sm:gap-4`, and development builds warn about each lazy `div` that uses one of them. Give the `header` or `footer` of an `sn-section` inside it the `sticky` class, so that it stays on screen while the section's rows scroll by.
- **Lazy grids.** A lazy `div` with the `grid` class creates its cells as they scroll into view, the way SwiftUI's `LazyVGrid` and `LazyHGrid` do. When it scrolls vertically, `grid-cols-*` sets its columns: `grid-cols-3` gives three equal columns, a fixed track such as `grid-cols-[80px_1fr]` gives one column of that width, and `grid-cols-[repeat(auto-fill,minmax(80px,1fr))]` fits as many columns of at least 80 points as the room allows, and when it scrolls horizontally, `grid-rows-*` sets its rows the same way. `gap-x-*` and `gap-y-*` set the space between cells, and the cells ignore `col-span-*` and `row-span-*`, which development builds warn about.
- **Sizing to the container.** `containerrelativeframe` sizes an element relative to the nearest container around it, such as a scrolling `div`, an `sn-stack`, or the window, like SwiftUI's `containerRelativeFrame`. As a bare attribute, it makes the element as wide as the container. Set it to `vertical` or `both` to size the height too, or pass an object: `axes` picks the axes, `count` splits the container into that many columns with `spacing` points between them, `span` sets how many of those columns the element covers, and `fraction` scales the result. For instance, `{ fraction: 0.8 }` makes a page 80% as wide as the scrolling `div` around it, and `{ count: 3, span: 2, spacing: 10 }` makes an element two columns wide in a three-column grid. With `alignment`, the content sits inside the element and the size includes its own padding and border. Pair it with `snap="view"` on the scrolling `div` for a carousel whose next page peeks in from the edge.
- **Margins in scrolling content.** `safeareapadding` adds space to the safe area around an element's content, like SwiftUI's `safeAreaPadding`, and takes the same values as `padding`. On a `div` that scrolls horizontally, `safeareapadding={{ horizontal: 20 }}` starts the first item 20 points in, in line with the screen's margins, and still lets items scroll to the edge. `contentmargins` insets the content of a scrolling `div` or an `sn-list`, or of the ones inside the element, like SwiftUI's `contentMargins`, and keeps the scroll bars at the edge. It sets only the edges you give, so `contentmargins={{ top: 24 }}` keeps a list's default side margins.
- **Scroll effects.** `scrolltransition` changes an element as it scrolls into and out of view, like SwiftUI's `scrollTransition`, and `parallax` moves it relative to the scroll. Swift computes both on every frame, so no JavaScript runs while the user scrolls. Each effect of `scrolltransition` takes `[edge, identity]`, its value at the edge of the scroll view and its value in view. For example, `scrolltransition={{ opacity: [0, 1], scale: [0.8, 1] }}` fades and grows a card as it enters a carousel. The effects are `opacity`, `scale`, `blur`, `rotation`, `x`, `y`, and `brightness`, and you can pass three values, `[top, identity, bottom]`, to use different values at each edge. `animated` animates to the values when the element crosses `threshold`, the fraction of it that must be visible, instead of following the scroll. `parallax={{ factor: 0.2 }}` makes an element lag 20% behind the scroll, measured from the top of its scroll view, and in a horizontal scroll view, set `axis: "horizontal"`.
- **Pull to refresh.** An `sn-list` or a scrolling `div` with an `onrefresh` handler lets the user pull it down to refresh. If the handler returns a promise, the spinner keeps spinning until the promise settles, so `onrefresh={async () => (items = await load())}` shows the new items as the spinner goes away. If the promise rejects, the spinner stops and the error shows up like any other error from your app. The handler receives an `AbortSignal` that aborts if the list or the `div` goes away before the refresh finishes, so pass it on to `fetch`.
- **Lists.** `variant` sets the list style: `plain`, `inset`, `grouped`, `insetGrouped`, `sidebar`, or `automatic`. To let the user select rows, give each row a `tag` and set `selection` on the `sn-list` to the selected row's `tag`, or `null` when nothing is selected. `onselectionchange` receives the new `tag` when the user selects a row; either one turns selection on. With `multiple`, `selection` is an array of tags, and `bind:selection` keeps the selection in your state. `editing` turns on edit mode, and `oneditingchange` reports when SwiftUI turns it on or off, and `bind:editing` binds it. An `sn-edit-button` in an `sn-toolbar` gives the user the standard Edit and Done button for the lists on its screen, so you don't need to build that toggle yourself, and each `sn-screen`, `sn-tab`, and presentation keeps its own edit mode.
- **Outlines.** Nested `details` elements inside an `sn-list` make an outline, like SwiftUI's `OutlineGroup`. Render a tree with a snippet that calls itself for each item's children, and rows with a `tag` can be selected at any depth, while tapping a folder row without a `tag` expands it. An `sn-section` with `expanded` or `bind:expanded` collapses as a whole, and in a `sidebar` list the user collapses it from its header.
- **Tables.** An `sn-table` shows rows of data in columns, like SwiftUI's `Table`, and its `sn-table-column` children set each column's `title` and optional `width`, and each `sn-table-row` holds one cell element per column, in order. Give rows a `tag` and use `selection` or `bind:selection`, with `multiple` for several rows, just like an `sn-list`. Set `bind:sort` to make the headers sortable: the table reports `{ column, order }` and you sort your array. On iPhone and in other compact widths, a table shows only its first column, so put the most important content there.
- **Deleting and moving rows.** Put `ondelete` or `onmove` on an `sn-list` or an `sn-section` to let the user delete or reorder its rows, by swiping or in edit mode. `ondelete` receives the positions of the deleted rows among that element's children, and `onmove` receives `{ from, to }`: the positions of the rows that moved, and the position they moved to, counted before the move. Pass that straight to `move` from `@sveltenative/swiftui` to reorder your array the same way: `onmove={({ detail: { from, to } }) => move(items, from, to)}`. You can add `deletedisabled` or `movedisabled` to a row to keep it in place.
- **Rows.** Any element in a list takes `rowinsets` (a number, or `{ top, leading, bottom, trailing }` with `horizontal` and `vertical` as shorthands), `rowseparator` (`visible`, `hidden`, `automatic`, or a boolean), `rowseparatortint`, and `rowbackground`. On iOS 26, `indexlabel` on an `sn-section` adds a letter to the list's section index, the column of letters along the trailing edge that jumps to each section, and `sectionindex` on the `sn-list` shows or hides it.
- **Sizes.** Any element sends `onresize` with its `{ width, height }` in points when it first appears and whenever its size changes, so you can lay out by size without SwiftUI's `GeometryReader`. The host only reports scroll and size changes for elements that have a handler.
- **The fold and the camera.** Any element sends `onreservedregionschange` with the areas of the screen that the device reserves and that overlap the element: `division` for the fold of an open iPhone Duo, and `occlusion` for a camera, the Dynamic Island, or window controls. Each region has `kind`, `active`, `x`, `y`, `width`, `height`, and `margins`, in points in the element's coordinates, so you can move content away from the fold without reading the screen size. The element gets the list when it first appears and again whenever it changes. An element inside the safe area usually doesn't overlap the camera, so put the handler on an element with `ignoressafearea` to see it, or read `env.reservedRegions` for the whole screen, and the list stays empty before iOS 27.1.
- **Event handlers.** A handler on an HTML element, such as `input`, `button`, `form`, `a`, or `div`, receives a DOM event, the same as on the web. `event.currentTarget` is the element the handler is on, so `event.currentTarget.value` is the text in `oninput`, and `event.currentTarget.checked` is the new state in a checkbox's `onchange`. Click, input, change, submit, reset, focusin, and focusout events bubble up to the HTML elements around the one where they started, and `stopPropagation()`, `stopImmediatePropagation()`, and capture listeners work as they do in the DOM. `preventDefault()` keeps an `a` from following its link, and on other events it only sets `defaultPrevented`, because the host has already acted. Handlers on native elements, such as `sn-list`, `hstack`, or an `ios:` element, still get the new value itself, as do `onlongpress`, `onscroll`, `onresize`, and the other events that have no DOM counterpart. To react to an event only once, keep a flag in your state and check it in the handler.
- **Text fields.** An `input` with a text `type` (`text`, `email`, `password`, `search`, `tel`, or `url`) fires `oninput` on every keystroke. Set `debounce` to a number of milliseconds to wait until the user pauses typing instead, which helps when each change starts a search or a request. The field shows what the user types right away either way, and text that is still waiting goes out before any other event. When the user presses Return, leaves the field, taps a button, or closes the screen, `oninput` runs first, so a Save button reads what the user typed. While the user composes text with an input method, such as Japanese or Chinese, the field shows the text being composed and waits until the user confirms it before `oninput` runs, so a handler that changes the text, such as one that uppercases it, doesn't break the composition. Pressing Return or leaving the field fires `onchange`, and inside a `form` it also submits the form, and `variant` is `automatic`, `plain`, or `roundedBorder`. A `textarea` is the multiline field, which takes the same `value`, `oninput`, and `debounce` and grows as the user types more lines.
- **Keyboards.** The text types of `input`, and `textarea`, take `inputmode` to pick the keyboard (`none`, `text`, `decimal`, `numeric`, `tel`, `search`, `email`, or `url`), and `autocomplete` to tell iOS what the text is, as an HTML token such as `email`, `username`, `current-password`, `new-password`, or `one-time-code`, so it can offer AutoFill and passwords. `type` already picks a keyboard, so set `inputmode` only to override it. `autocapitalize` is `none`, `sentences`, `words`, or `characters`, `autocorrect="off"` turns off autocorrection, and `enterkeyhint` names the Return key: `enter`, `done`, `go`, `next`, `previous`, `search`, or `send`.
- **Number fields.** An `input` with `type="number"` edits a number and shows a stepper beside the field. Its `value` takes a number, a numeric string, or `null`, and `min`, `max`, and `step` set the limits and the amount each press adds or subtracts, and `step="any"` allows any number. In `oninput` and `onchange`, `event.currentTarget.valueAsNumber` is the number, or `NaN` when the field is empty or doesn't hold a number, and `bind:value` binds the number, or `null`. `format` shows and parses the number with `Intl.NumberFormatOptions` names: `style` as `decimal`, `percent`, or `currency`, with `currency` such as `USD`, and `minimumFractionDigits` and `maximumFractionDigits`. Text that doesn't parse under `format` makes the field invalid; on submit, `oninvalid` runs and the field's `validationMessage` holds the message.
- **Secure fields and text areas.** An `input` with `type="password"` hides what the user types, which suits passwords. A `textarea` edits many lines of text and scrolls; give it a `height`, and it works like a text `input`, with `value`, `oninput`, `debounce`, and `focused`.
- **Selection.** A `textarea`, or a text-type `input` (`text`, `search`, `url`, `tel`, or `email`), reports the cursor and the selected text with `onselectionchange`, where `event.currentTarget.selectionStart` and `selectionEnd` are offsets into its value, but a `password` input doesn't report its selection because SwiftUI's secure field has no selection to bind. The offsets count the way JavaScript string indices do, so `value.slice(selectionStart, selectionEnd)` is the selected text, and when nothing is selected, the two are equal. You can set `selection` to move the cursor or select text, for example `{ start: 0, end: value.length }` to select everything, or use `bind:selection` to keep your state in sync. When an offset falls in the middle of an emoji or another character made of several code units, it moves to the start of that character.
- **Images.** An `img` with `asset` shows an image from the asset catalog, and one with `src` shows a file in the app bundle, such as `src="photos/beach.jpg"`. It keeps the image's own size unless you set `fit` to `fit` or `fill` to scale it into its frame, `stretch` to fill the frame exactly, or `tile` to repeat it, and `renderingmode="template"` draws it in the foreground color. VoiceOver reads an asset image's name unless you set `alt`; an empty `alt` marks the image as decorative. A `src` file decodes in the background, so a large photo doesn't hold up the first frame, and an empty space the size of the image holds its place until it's ready. A file named with `@2x` or `@3x`, such as `logo@3x.png`, draws at that scale.
- **Remote images.** An `img` with a full `https` URL in `src` loads the image and scales it to fit its frame, unless you set `fit="fill"`, which fills the frame instead. Give it a `width` and `height`, and set `loading="lazy"` so it waits until the image is near the screen. `onload` runs once when the image appears, and `onerror` runs once with an `ErrorEvent` whose `message` says why if it can't load. Images download through the shared URL cache, which follows the server's caching headers. In a list that scrolls the same images in and out, set `cache="memory"` to keep the decoded images in memory as well, or set `cache="none"` to download the image every time. The decoded images share a budget of a sixteenth of the device's memory, up to 256 MB, and the least recently shown ones go first. An empty `src`, or one that isn't a full URL such as `https://example.com/photo.png`, can't load.
- **Web pages.** On iOS 26 and later, an `iframe` shows the web page at `src`, such as `src="https://example.com"`, or the HTML you pass in `srcdoc`. Since a `srcdoc` page has no URL of its own, you should put absolute URLs in it. A `<base href>` in `srcdoc` sets the base for relative links and resources only when it is an absolute URL, such as `<base href="https://example.com/docs/">`, and a relative `<base href="/docs/">` resolves against `about:blank`, so it doesn't help. When `src` or `srcdoc` changes, the new page loads and the old one stops, and once the page finishes loading, `onload` runs and `event.currentTarget.contentDocument` holds its `URL` and `title`. `onerror` receives an `ErrorEvent` whose `message` says why when the page can't load, when `src` is missing or isn't a full `http` or `https` URL, and when you set both `src` and `srcdoc`. `contentbackground="hidden"` removes the page's white background, so the element's own background shows through. On earlier versions of iOS, the element stays empty and runs `onerror`.
- **Downsampling.** A photo decodes at its full size, even when it's shown in a small frame. Set `downsample` on an `img` to the longest side the image needs, in points, and it decodes at that size for the screen's pixel density instead: `downsample={120}` turns a 6000 by 4000 pixel photo into a 360 by 240 pixel image on a 3× screen.
- **Symbols.** Without a `label`, VoiceOver reads an `sn-icon` with SwiftUI's built-in description of the symbol. Set `label` to say what the icon does, especially on icon-only buttons: `<sn-icon name="sf:trash" label="Delete to-do" />`. `variant` adds variants like `fill` or `circle fill`, and `value` with a value from 0 to 1 fills a variable symbol such as `wifi` part of the way. `rendering` is `monochrome`, `hierarchical`, `palette`, or `multicolor`; with `palette`, `colors` lists up to three colors. `effect` animates the symbol: `bounce`, `pulse`, `variableColor`, `breathe`, `rotate`, `wiggle`, or `scale`, and it repeats while `active` is true, which is the default. With a `trigger` value, it plays once each time the value changes instead, and `scale` scales the symbol up and back down. `appear` and `disappear` show and hide the symbol with an animation, like SwiftUI's appear and disappear symbol effects. With `effect="appear"`, the symbol draws itself in when it first shows up, and `active={false}` hides it until `active` turns `true` again. With `effect="disappear"`, the symbol is hidden while `active` is true, so write `active={isHidden}`. `effectscope` picks whether an effect animates the symbol's layers one after another, with `byLayer`, or the whole symbol at once, with `wholeSymbol`.
- **Labels and links.** An `sn-label` shows a `title` with an icon, which comes from an icon name in `icon` such as `sf:tray` or `lucide:inbox`, an asset image in `src`, or an `sn-icon` child with no `name` whose children draw the icon, and the `variant` can show only the title or only the icon. An `a` with an `href` opens the address in the browser, and a route `href` such as `/items/1` pushes its screen inside an `sn-stack`. An `sn-share` opens the share sheet for its `item`, which can be a URL, text, a `File` or `Blob`, or an array of them. It takes an optional `subject` and `message`, and `preview` sets the title and image the share sheet shows for a single item; both use their children as the label, or `title` if you set it.
- **Forms.** A `form` gives a screen the grouped look of the Settings app, and its `novalidate` attribute turns off the constraint checks and its `onsubmit` receives a `SubmitEvent`. `new FormData(event.currentTarget)` collects the value of every named control the way a browser does: it leaves out disabled controls, unchecked checkboxes and radio buttons, and buttons, and a checkbox's `value` defaults to `on` (to read a single control, `event.currentTarget.elements.namedItem(name)` finds it by its `name`). Submit comes from a `button` with `type="submit"`, which is the default inside a `form`, or from Return in a text field. Reset comes from a `button` with `type="reset"`, and the form's `onreset` runs so you can reset your state; Svelte Native doesn't restore default values for you. Group the rows with `sn-section`, which shows an optional `header` above the rows and `footer` below them, and `label` and `output` make each row, as described below.
- **Constraint validation.** On submit, a `form` checks each enabled, named control against its attributes: a `required` control that's empty or unchecked, `minlength` and `maxlength`, `pattern` on text inputs, `min` and `max` on number, range, and date inputs, and the shape of `type="email"` and `type="url"`. The first control that fails runs `oninvalid` with the message in its `validationMessage` and gets the focus, and the submit stops unless you set `novalidate` on the `form` to skip the checks.
- **Labels and outputs.** A `label` shows its text on the leading side of a row, with the first control inside it or the control named by its `for` on the trailing side, as in Settings. Tapping the label activates that control, and next to a checkbox, the text is the toggle's title. An `output` shows a value, such as a calculated total, on the trailing side of a `label` row, and its `for` names the controls that the value comes from.
- **Pickers.** A `select` shows its `option` children as a picker, with the `label` child as the title of the row. Each `option` is one choice: its text is the title unless you set `label`, its `value` is what `event.currentTarget.value` holds in `onchange`, and `icon` adds an icon on iOS, such as `sf:bell`. You can set `variant` to one of `automatic`, `menu`, `segmented`, `wheel`, `inline`, or `navigation`; with `navigation` the options open on their own screen, so the picker has to sit inside an `sn-stack`. Add `multiple` to let the user pick several options, where `value` is then an array and `event.currentTarget.selectedOptions` in `onchange` lists the picked options in the order of the options. A multiple picker shows its options as rows with checkmarks, or with `variant="menu"` or `variant="navigation"` (as a menu or a screen of rows), and `bind:value` binds the array and shows the picked titles next to the label. Inside the picker, `optgroup` is a section that groups options under a heading.
- **Multiple dates.** An `sn-date-picker` shows a calendar where the user taps days on and off. Its `value` is an array of days as `YYYY-MM-DD` strings, which don't depend on the time zone. `min` and `max` limit the days the user can pick, and they take a `Date` or an ISO 8601 string, and a `YYYY-MM-DD` day works too.
- **Color inputs.** An `input` with `type="color"` lets the user pick a color, and `value` and `event.currentTarget.value` in its handlers use a hex string such as `#ff9500`.
- **Meters.** A `meter` shows `value` between `min` and `max` (which default to 0 and 1), with its children as its label. `current`, `minlabel`, and `maxlabel` add short text for the value and the ends, and `variant` is `circular`, `circularCapacity`, `linear`, or `linearCapacity`.
- **Empty states.** An `sn-empty` fills the space with an `icon`, a `title`, and a `description`, with its children as action buttons below them, and with `variant="search"` it shows the system's "No Results" message, mentioning `query` when you set it.
- **Menus.** An `sn-menu` opens a menu of its children when tapped, and its label is a `title` with an optional `icon`, or a `label` child. Inside, use `button`, `input` with `type="checkbox"` for a toggle, `select`, `hr`, `sn-section` (to group items, with an optional `header`), and nested `sn-menu` elements for submenus. A `select` in a menu shows its options in place; with `variant="menu"`, it becomes a submenu. With an `onprimaryaction` handler, a tap runs that handler and a long press opens the menu.
- **Tips.** An `ios:tip` shows a TipKit tip inline, and `popovertip` on any element shows one in a popover pointing at it; both take a `Tip` object with an `id`, a `title`, and an optional `message`, `icon`, and `actions`. TipKit remembers by `id` that the user closed a tip and doesn't show it again, even after the app restarts. Set `invalidated: true` once the user does what the tip suggests, and `ontipaction` runs with the `id` of the action the user tapped. The library calls `Tips.configure()` the first time it shows a tip, so if you need to pass options, call it yourself first in Swift.
- **Ranges.** An `input` with `type="range"` is a slider that goes from `min` to `max`, which default to 0 and 100, and snaps to multiples of `step`, which defaults to 1. `oninput` fires while the user drags, with the value in `event.currentTarget.valueAsNumber`, and `onchange` fires when they let go. A number input with a stepper works the same way, as described under number fields above.
- **Dates and times.** An `input` with `type="date"`, `time`, `datetime-local`, `month`, or `week` takes its value as a string in the format of its type: `YYYY-MM-DD`, `HH:mm`, `YYYY-MM-DDTHH:mm`, `YYYY-MM`, or `YYYY-Www`. `min` and `max` use the same format, `event.currentTarget.value` holds the string in `oninput` and `onchange`, `bind:value` binds it, and `variant` is `automatic`, `compact`, `graphical`, or `wheel`. A `week` input's value is the ISO week of the day the user picks, and `month` shows a month and a year. `input` with `type="time"` takes a `step` in seconds, which defaults to 60.
- **Clocks and live dates.** A `time` shows a date as text, formatted for the user's locale and time zone. Its `datetime` attribute takes the moment to show, as a `Date` or an ISO 8601 string. `date` sets how the date part is written (`numeric`, `abbreviated`, `long`, `complete`, or `omitted`), and `time` sets the time part (`shortened`, `standard`, `complete`, or `omitted`). `style` picks one of SwiftUI's date styles instead: `time`, `date`, `relative`, `offset`, or `timer`. The last three update by themselves, so `<time datetime={start} style="timer" />` counts up from `start` with no code of yours running. An `sn-timeline` redraws its children on a schedule that runs in Swift, like SwiftUI's `TimelineView`. A `time` inside it without a `datetime` shows the time of each tick, so `<sn-timeline><time time="standard" date="omitted" /></sn-timeline>` is a clock that ticks every second without any JavaScript running. `schedule` is `everysecond` (the default), `everyminute`, `animation` for every frame, or `{ periodic: seconds }`, and ticks land on whole intervals, so an `everyminute` clock changes as each minute starts; `paused` stops the ticks.
- **Progress.** A `progress` shows a bar filled to `value` out of `max` (which defaults to 1), or a spinner when there's no `value`, with its children as the label.
- **Attribute values.** Attributes reach Swift as JSON, so `null`, booleans, numbers, strings, arrays, and objects keep their types, and functions are never sent. A `Date` becomes an ISO 8601 string, a `BigInt` becomes a number, a `Map` becomes an object, and a `Set` becomes an array. `NaN`, `Infinity`, and `undefined` inside arrays become `null`, and `undefined` properties are dropped, and an attribute set to `null` or `undefined` is removed. Where an element expects a number, a numeric string like `spacing="8"` works too, and where it expects a string, a number or boolean is converted. Where it expects a boolean (like `checked` or `animated`), the values `false`, `0`, `null`, and `"false"` are false, and anything else, including the empty string of a bare attribute, is true. Since a bare attribute arrives as an empty string too, `disabled={name}` disables the element even when `name` is `""`, unlike a JavaScript `if` check, which treats an empty string as false. Pass a boolean, such as `disabled={name === ""}`, when the value can be an empty string.
- **Error boundaries.** `<svelte:boundary>` works as it does on the web, and when a child throws while rendering or in an effect, the boundary's `failed` snippet renders in its place. That snippet uses the same elements as the rest of your app. Calling `reset` tries the children again, and errors that a boundary catches don't show the debug error overlay.
- **Names.** `button`, `sn-icon`, `sn-label`, `sn-menu`, `sn-section`, `progress`, `circleshape`, `ellipseshape`, `pathshape`, and `canvasview` have these names, and the HTML and SVG elements that share a name, such as `button` and `progress`, are drawn natively. `circleshape`, `ellipseshape`, and `pathshape` are named apart from the SVG `circle`, `ellipse`, and `path`, which draw inside an `svg`. Two prefixes are short for long words that come up often: `nav` for navigation, as in `sn-stack` and `navbarvisibility`, and `a11y` for accessibility, as in `a11ychildren`, and every other name spells its words out, as in `hittestable`.

## Rich text

A `span` inside a `p` styles part of the text, the way a `<span>` does. The spans join into one SwiftUI `Text`, so the text wraps as a whole, and each span keeps its own `font`, `weight`, `color`, and `background` on top of the styles around it:

```svelte
<p color="secondary">
  The counter is at <span weight="bold" color="primary">{count}</span>. Read the
  <a href="https://svelte.dev" underline>docs</a>.
</p>
```

To use a font that isn't a system style, set `fontname` to the font's PostScript name, such as `Georgia-Bold`. With `size`, the font has that fixed size, and with `font` as well, the size scales with Dynamic Type relative to that text style, and spans take `fontname` too. A custom font must be listed under `UIAppFonts` in the app's Info.plist. If no installed font has the name, SwiftUI falls back to the system font.

A custom font can also list fallbacks with `fontfallbacks`, an array of PostScript names. They're tried in order for characters that the `fontname` font doesn't have. For example, `fontfallbacks={["GeezaPro"]}` covers Arabic text in a Latin font, and without a fallback, SwiftUI picks a system font for those characters.

`textcase` draws text in `uppercase`, `lowercase`, or `capitalize`, which capitalizes the first letter of each word, like CSS `text-transform`, and the elements inside inherit it until `textcase="none"` turns it off again. `uppercase` and `lowercase` apply to all the text inside the element, button titles included, while `capitalize` applies to `p` elements. Only the drawing changes: the text that Svelte holds keeps its own case.

`imagescale` sizes SF Symbols relative to the font, like SwiftUI's `imageScale`: `small`, `medium` (the default), or `large`. The elements inside inherit it, so `imagescale="large"` on an `hstack` enlarges every symbol in it, including the icons of labels and buttons.

An `a` with an `href` is a link that opens in the browser. Spans also take `italic`, `underline`, and `strikethrough`, and a span can turn a decoration back off with `underline={false}`.

A span can also take `onclick` and the pointer events `onpointerenter`, `onpointermove`, and `onpointerleave`, so that a word or phrase can respond on its own while the paragraph still wraps as one `Text`. It also works for a `span` inside a `p`, and for inline HTML elements such as `a`, `b`, and `span` inside a `p`. An `onclick` handler reads the span's bounds in window coordinates from `event.currentTarget`, where `getBoundingClientRect()` covers the whole span and `getClientRects()` has one rectangle per line, so a span that wraps onto two lines has two. A pointer event handler reads the same bounds from `event.currentTarget`, as of the latest tap or hover on the span. Use them to place a popover or a highlight next to the span:

```svelte
<p>
  Look up
  <span
    underline
    underlinestyle="dotted"
    onclick={(event) => (anchor = event.currentTarget.getBoundingClientRect())}
  >
    sultan
  </span>
  in the dictionary.
</p>
```

Spans respond only to `onclick` and the pointer events; other gestures, such as drags and long presses, need their own element. When spans are nested, only the innermost span with a handler runs, and VoiceOver lists each tappable span as an action on the text, named after the span's text.

`textreveal` draws only part of a `p`, for text that types itself out or appears as it streams in. Set it to a value from 0 to 1, and the characters up to that point show, each one fading in as the progress passes it. Pass `{ progress, unit }` to reveal the text a `word` or a `line` at a time instead. Change the progress inside `withAnimation`, and the reveal animates to the new value:

```svelte
<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  let shown = $state(0);
</script>

<p textreveal={{ progress: shown, unit: "word" }}>
  Every word fades in on its own.
</p>
<button
  onclick={() =>
    withAnimation(() => (shown = 1), { type: "easeInOut", duration: 1500 })}
>
  Reveal
</button>
```

The hidden text still takes up its space, so the layout doesn't move as the text appears, and VoiceOver reads all of it.

For text from Markdown, set `markdown` to the source, or set it with no value to read the text inside the element:

```svelte
<p
  markdown="Rendered by **[Svelte](https://svelte.dev)** as native _SwiftUI_."
/>
<p markdown>Use `bind:this` for **focus**.</p>
```

Only inline Markdown works (bold, italic, strikethrough, code, and links), and headings, lists, and other blocks show up as plain text, with line breaks kept, and with `markdown`, nested `span` elements are ignored.

Inside a `p` or a heading, the HTML inline tags style text the way a browser does by default. `strong` and `b` are bold, `em` and `i` are italic, `code` and `kbd` are monospaced, `del` and `s` are struck through, `ins` and `u` are underlined, `mark` is highlighted, `sub` and `sup` sit below and above the baseline, and `br` starts a new line, and `a` with an `href` is a link while `span` groups text without styling it. The block tags, such as `p`, `h1` to `h6`, `ul`, `ol`, `blockquote`, `pre`, and `table`, work outside text, mainly for Markdown, which is covered in [Libraries](libraries.md#mdsvex). An `svg` draws natively too, with the shapes, groups, and text inside it, so icons and charts from SVG work. The [element reference](reference.md#html-and-svg) lists each HTML and SVG element and the attributes it takes, and `svelte-check` reports any other element or attribute.

To wrap children into rows, such as tags or chips, use a `div` with `flex flex-wrap`, which starts a new row when the next child doesn't fit, the same way words wrap in a paragraph. Use `gap-x-*` for the gap between children in a row, `gap-y-*` for the gap between rows, and `justify-center` or `justify-end` to align each row.
`baselineoffset` moves `p` text up or down from the baseline in points, which is useful for footnote markers and fractions. `underlinestyle` (`solid`, `dotted`, or `dashed`) and `underlinecolor` change how an underline looks when `underline` is set. `monospaceddigit` gives the digits the same width, so a counter or a column of numbers doesn't shift as its value changes.

## Colors and shapes

`color`, `background`, `fill`, and `stroke` take any of these:

| Value                                           | Examples                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A SwiftUI color                                 | `blue`, `pink`, `clear`, `accent`                                                                                                                                                                                                                                                                                                                                          |
| A UIKit system color, which adapts to dark mode | `systemBackground`, `secondaryLabel`, `separator`, `systemGray4`                                                                                                                                                                                                                                                                                                           |
| A CSS named color                               | `crimson`, `steelblue`, `rebeccapurple`, `transparent`                                                                                                                                                                                                                                                                                                                     |
| A hex color                                     | `#f80`, `#f808`, `#ff8800`, `#ff880080`                                                                                                                                                                                                                                                                                                                                    |
| A CSS color function                            | `rgb(255 62 0 / 50%)`, `rgba(255, 62, 0, 0.5)`, `hsl(14 100% 50%)`, `hsla(14, 100%, 50%, 0.5)`, `hwb(14 0% 0%)`, `lab(56 66 70)`, `lch(56 96 47)`, `oklab(0.66 0.17 0.14)`, `oklch(66% 0.22 40)`, `color(display-p3 1 0.25 0)`                                                                                                                                             |
| A color for each appearance                     | `light-dark(#00000026, #ffffff40)`, `light-dark(white, systemGray6)`                                                                                                                                                                                                                                                                                                       |
| A hierarchical style                            | `primary`, `secondary`, `tertiary`, `quaternary`, `quinary`                                                                                                                                                                                                                                                                                                                |
| A material                                      | `ultraThinMaterial`, `thinMaterial`, `regularMaterial`, `thickMaterial`, `ultraThickMaterial`, `bar`                                                                                                                                                                                                                                                                       |
| Any color's gradient                            | `blue.gradient`, `#3366ff.gradient`                                                                                                                                                                                                                                                                                                                                        |
| A gradient object                               | `{ linear: ["red", "orange"], start: "topLeading", end: "bottomTrailing" }`, `{ radial: [...], endRadius: 80 }`, `{ angular: [...] }`. A radial gradient needs `endRadius`, because SwiftUI's radial gradients don't scale to their frame. `{ mesh: [...], width: 3 }` for a mesh gradient, like SwiftUI's `MeshGradient`, with one color for each point of a 3 by 3 grid. |

Some CSS names are also SwiftUI color names: `red`, `orange`, `yellow`, `green`, `teal`, `cyan`, `blue`, `indigo`, `purple`, `pink`, `brown`, `gray`, `white`, and `black`. Those names mean the SwiftUI color, which adapts to dark mode, so `red` isn't CSS's `#ff0000`, and when you need the exact CSS color, write the hex value. `transparent` is the same as `clear`, and CSS names are case-insensitive. Hues take `deg`, `grad`, `rad`, or `turn`, and `deg` is the default. `color()` takes the `srgb`, `srgb-linear`, and `display-p3` color spaces, and `lab`, `lch`, `oklab`, `oklch`, and `display-p3` colors keep the colors that lie outside sRGB. `light-dark()` takes two colors of any of these kinds except styles and gradients: the first in light mode and the second in dark mode.

Gradient colors can be plain colors, spaced evenly, or `{ color, location }` stops, and `tint` and the colors of nested `span` elements take plain colors only.

The shape elements draw SwiftUI shapes, filled with the foreground style unless you set `fill`, `stroke`, or both:

```svelte
<roundedrectangle
  cornerradius={12}
  fill="regularMaterial"
  stroke="separator"
  width={120}
  height={44}
/>
<circleshape stroke="teal" linewidth={3} dash={[5, 3]} width={40} height={40} />
<pathshape
  d="M12 12V2a10 10 0 1 1-10 10z"
  viewBox="0 0 24 24"
  fill="orange"
  width={40}
  height={40}
/>
```

`stroke` draws the outline centered on the shape's edge, so half of its width falls outside the frame. `strokeborder` draws the outline inside the edge, like SwiftUI's `strokeBorder`, which keeps it within the frame. Use `strokeborder` for panel borders and rings that must sit on exact pixels, and when both are set, `strokeborder` takes precedence.

| Element                                  | SwiftUI                        | Attributes                                                                    |
| ---------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------- |
| `rectangle`                              | `Rectangle`                    |                                                                               |
| `roundedrectangle`                       | `RoundedRectangle`             | `cornerradius`, `cornerstyle`                                                 |
| `unevenroundedrectangle`                 | `UnevenRoundedRectangle`       | `topleading`, `toptrailing`, `bottomleading`, `bottomtrailing`, `cornerstyle` |
| `circleshape`, `ellipseshape`, `capsule` | `Circle`, `Ellipse`, `Capsule` | `cornerstyle` (on `capsule`)                                                  |
| `pathshape`                              | A `Path` from SVG path data    | `d`, `viewBox`                                                                |

All of them also take `linewidth`, `linecap`, `linejoin`, `dash`, `dashphase`, and `fillrule` (`nonzero` or `evenodd`), and `cornerstyle` is `continuous`, the default, or `circular`, and a `pathshape` reads every SVG path command, including arcs. With a `viewBox`, it scales the path to fit its frame the way an SVG icon does; without one, it draws the path at its own coordinates.

For a drawing with many parts, such as a chart or a particle field, use a `canvasview`. It takes the same children as an `svg` and draws all of them with one SwiftUI `Canvas`, so 500 circles cost one view instead of 500. Unlike an `svg`, it fills the space it's offered, the way SwiftUI's `Canvas` does, so give it a `height` or a frame. It draws in points from its top-left corner, and a `viewBox` scales the drawing to fit instead:

```svelte
<canvasview height={160}>
  <g fill="orange">
    {#each points as point (point.id)}
      <circle cx={point.x} cy={point.y} r={3} />
    {/each}
  </g>
</canvasview>
```

The children take the SVG attributes that the [element reference](reference.md#html-and-svg) lists. The `canvasview` itself takes the modifiers instead of SVG presentation attributes, so wrap children in a `g` to give them the same `fill` or `stroke`, and VoiceOver reads the text of a `title` child or the `aria-label`, and skips a `canvasview` that has neither.

`brightness`, `colormultiply`, `blendmode`, and `compositinggroup` change how an element's colors mix with what's behind it. `brightness` is a number from -1 to 1 that lightens or darkens the element, and `colormultiply` multiplies the element's colors by a color, which tints it. `blendmode` takes one of the CSS blend mode names, such as `multiply`, `screen`, or `color-dodge`. Set `compositinggroup` to blend an element's children as one layer, so the blend mode and `opacity` apply to the group rather than to each child.

`grayscale`, `saturation`, `contrast`, `huerotation`, `colorinvert`, and `luminancetoalpha` filter an element's colors, like the SwiftUI modifiers of the same names, and `grayscale` takes a value from 0 to 1, or no value for fully gray. `saturation` and `contrast` take a factor where 1 leaves the colors unchanged and 0 removes all color or all contrast. `huerotation` turns every color around the color wheel by a number of degrees. `colorinvert` inverts every color, and `luminancetoalpha` turns the element into a black mask whose opacity follows each color's brightness.

`drawinggroup` draws an element's content into one offscreen image with Metal before it reaches the screen, like SwiftUI's `drawingGroup`. That speeds up complex drawing, such as a chart made of hundreds of shapes, but anything the content draws outside the element's frame, such as an offset child, is cut off. The element's own background, shadows, and transforms are drawn outside the image, so they still show. `geometrygroup` makes an element animate its position and size as one unit, like SwiftUI's `geometryGroup`, so its children are laid out inside its current frame as it animates. Without it, a child that appears while the element grows jumps straight to where it ends up, but with it, the child moves along with the element.

### Metal shaders

`shader` runs a Metal shader on an element, like SwiftUI's `colorEffect`, `distortionEffect`, and `layerEffect`. Write the function in a `.metal` file in the app target and mark it `[[ stitchable ]]`, then name it from Svelte:

```metal
#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>
using namespace metal;

[[ stitchable ]] half4 duotone(float2 position, half4 color, half4 dark, half4 light) {
    half luminance = dot(color.rgb, half3(0.2126h, 0.7152h, 0.0722h)) / max(color.a, 0.001h);
    return half4(mix(dark.rgb, light.rgb, luminance) * color.a, color.a);
}
```

```svelte
<img
  src="asset:Logo"
  shader={{
    function: "duotone",
    arguments: [{ color: "indigo" }, { color: "mint" }],
  }}
/>
```

`type` is `color` unless you set `distortion` or `layer`, and `arguments` come after the ones SwiftUI passes: numbers, arrays of 2 to 4 numbers, `{ color }`, `{ floats }`, `"bounds"`, and `"time"`, the seconds since the element appeared. With `"time"`, SwiftUI redraws the element on every frame, so the shader animates without any JavaScript running. A `distortion` or `layer` shader that moves pixels needs `maxSampleOffset`, the farthest distance in points that it reads from. The app reports a function or library that it can't find, along with the functions that the library has. Building `.metal` files needs Xcode's Metal toolchain, which you install with `xcodebuild -downloadComponent MetalToolchain`.

## How attributes are named

The names follow a few rules, so you can often guess one you haven't looked up:

- Attribute names are lowercase with no separators, like HTML's (`cornerradius`, `scrolldismisseskeyboard`), but names that come from SVG keep SVG's spelling, such as `viewBox`.
- Keys inside an object are camelCase when they have more than one word: `{ startRadius, endRadius }`, the `topLeading` corner of a `clipshape`, and `contentWidth` in the `onscroll` payload, and one-word keys are lowercase, as in `{ color, width }`.
- A state attribute that the user can change reports the change with an event named after it: `presented` with `onpresentedchange`, `expanded` with `onexpandedchange`, and `selection` with `onselectionchange`, and `bind:` uses the same pair. Form controls follow the web instead: `value` with `oninput` or `onchange`, `checked` with `onchange`, `open` with `ontoggle`, and `focused` with `onfocus` and `onblur`.
- `axis` takes one direction, `horizontal` or `vertical`, and `axes` takes `horizontal`, `vertical`, or `both`, and a CSS stack lays out its children in its `direction`.
- Each idea has one name on every element that has it, such as `fit` for how an image scales into its frame and `tracking` for the space between letters.

## Platform elements

Elements and attributes that exist on only one platform carry a namespace, which is `ios:` for iOS and `android:` for Android, as in `ios:glass-effect`. The `platform` option of `svelteNative()` sets the platform a build targets: `"ios"` (the default), `"android"`, or `"web"`. An iOS build accepts `ios:` elements anywhere, so an app that targets only iOS needs nothing more. In a build for another platform, an `ios:` element or attribute fails the build with an error that names its line, unless it sits in a branch the build drops, and the same error applies to `android:` in an iOS or web build.

If you want to branch on the platform, import `platform` from `@sveltenative/swiftui/platform` and compare it inside an `{#if}` block:

```svelte
<script lang="ts">
  import { platform } from "@sveltenative/swiftui/platform";
</script>

{#if platform === "ios"}
  <ios:glass-effect spacing={8}>
    <button>Share</button>
  </ios:glass-effect>
{:else}
  <button>Share</button>
{/if}
```

The build replaces `platform` with the name of its target in components and in `.ts` modules alike, so the branches for other platforms never reach the bundle. The check follows `{:else if}` and `{:else}` branches and understands tests that use `!==`, `!`, `&&`, and `||`. `platform` is the build target, which never changes while the app runs, whereas `env.platform` is the operating system the app runs on, such as `"macos"` when an iOS build runs on a Mac.

When a component differs too much for one branch, write one file per platform. An import of `./ShareButton.svelte` picks `ShareButton.ios.svelte` in an iOS build, `ShareButton.android.svelte` in an Android build, and `ShareButton.web.svelte` in a web build. If the platform has no file of its own, the import falls back to `ShareButton.svelte`. A file named for a platform can use that platform's elements directly, without wrapping them in a branch.

The Vite plugin runs these checks, and you can see the same errors in svelte-check or your editor as well, by passing the platform to the preprocessor, as in `svelteNativePreprocess({ platform: "android" })`.

## Binding values

`bind:` keeps your state in sync with an attribute that the user can change, such as the text in a field or whether a sheet is showing:

```svelte
<script lang="ts">
  let name = $state("");
  let volume = $state(50);
  let notify = $state(true);
  let editing = $state(false);
</script>

<input type="text" placeholder="Name" bind:value={name} />
<label>Volume <input type="range" bind:value={volume} /></label>
<label>Notifications <input type="checkbox" bind:checked={notify} /></label>
<button onclick={() => (editing = true)}>Edit</button>
<dialog bind:open={editing}><p>Editing {name}</p></dialog>
```

| Element                                                                                    | Binds                                   |
| ------------------------------------------------------------------------------------------ | --------------------------------------- |
| `input` (text, search, url, tel, and email types)                                          | `value`, `selection`                    |
| `input` (number, range, date, time, and color types)                                       | `value`                                 |
| `input` (checkbox and radio types)                                                         | `checked`                               |
| `input` (file type)                                                                        | `files`                                 |
| `textarea`                                                                                 | `value`, `selection`                    |
| `select`, `sn-date-picker`                                                                 | `value`                                 |
| `dialog`, `details`                                                                        | `open`                                  |
| `sn-section`                                                                               | `expanded`                              |
| `sn-tabs`                                                                                  | `selection`                             |
| `div`, `section`, `header`, `footer`, `nav`, `main`, `article`, `aside` (when they scroll) | `scrollid`                              |
| `sn-list`                                                                                  | `selection`, `editing`, `scrollid`      |
| `sn-table`                                                                                 | `selection`, `sort`                     |
| `sn-stack`                                                                                 | `path`                                  |
| `sn-split`                                                                                 | `visibility`, `compactcolumn`           |
| `sn-search`                                                                                | `value`, `presented`, `tokens`, `scope` |
| `sn-inspector`                                                                             | `presented`                             |
| `ios:scene-accessory`                                                                      | `enabled`                               |

Every element can also bind `focus`, the field inside it that has focus, and `a11yfocused`, whether VoiceOver focus is on it, and fields and any element with `focusable` can bind `focused`.

A binding on any other attribute fails the build, with a message that lists what the element can bind. The binding updates your state before the element's own handlers run, so an `oninput` next to `bind:value` already sees the new text. To change a value on its way in, use a function binding: `bind:value={() => name, (value) => (name = value.slice(0, 12))}` limits a field to 12 characters, and the field shows the shortened text. With `bind:open`, a `dialog` is shown while the value is true, and the value becomes false when the user dismisses it.

`bind:` needs `svelteNativePreprocess()` in `svelte.config.js`, as in [Getting started](getting-started.md), and it covers the elements that come with Svelte Native and the native components you register. On a native component, `bind:name` sets the `name` attribute and updates your state when the component sends a `namechange` event, as [Native modules and components](native-modules.md#native-components) describes.

## Element handles and focus

`bind:this` gives you a handle to an element, typed as the DOM element for its tag, such as `HTMLInputElement` for `input`; the variable holds that handle for as long as the element is rendered and goes back to `null` when the element is gone. Call the handle's methods to move focus, scroll, or read the element's size and position:

```svelte
<script lang="ts">
  import { tick } from "svelte";

  let field = $state<HTMLInputElement | null>(null);
  let rows = $state<HTMLElement | null>(null);
</script>

<sn-list bind:this={rows}>
  <input type="text" bind:this={field} onchange={() => field?.focus()} />
  <!-- rows -->
</sn-list>
<button
  onclick={async () => {
    await tick();
    rows?.lastElementChild?.scrollIntoView({
      block: "end",
      behavior: "smooth",
    });
  }}
>
  Jump to the end
</button>
```

| Member                                                              | What it does                                                                                                                                                                                                               |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `focus()`, `blur()`                                                 | Moves keyboard focus to the element, or takes it away                                                                                                                                                                      |
| `scrollIntoView({ block, inline, behavior })`                       | Scrolls the nearest scrolling `div` or `sn-list` until the element is visible. `block` is `start` (the default), `center`, or `end`, `inline` is `start`, `center`, or `end`, and `behavior: "smooth"` animates the scroll |
| `scrollTo({ top, left, behavior })`, `scrollTo(x, y)`               | On a scrolling `div` or an `sn-list`, scrolls to an offset in points from its top leading corner                                                                                                                           |
| `getBoundingClientRect()`                                           | Returns the element's frame in window coordinates, in points, from the last layout. It returns zeros until the element has been laid out once                                                                              |
| `children`, `firstElementChild`, `lastElementChild`                 | The element's child elements                                                                                                                                                                                               |
| `requestSubmit()`, `reset()`, `checkValidity()`, `reportValidity()` | On a `form`, submit it, reset it, or check its fields the way a browser does                                                                                                                                               |

Calls made before the element reaches SwiftUI wait for it, so you can call `focus()` right after rendering a field; calls made after the element is gone do nothing. A DOM member that the handle doesn't implement, such as `showPicker()`, is `undefined` (in development, reading it also logs a warning once), so calling it throws a `TypeError` and feature checks like `"showPicker" in input` report it as missing.

`scrolldisabled` stops a scrolling `div` or an `sn-list` from scrolling and keeps its content in place. `onscrollend` runs when scrolling stops, the same as on the web, and `onsnscrollphase` reports each phase that SwiftUI reports, such as `tracking` while a finger is on the content or `decelerating` after it lifts, along with the scroll's `velocity` when SwiftUI reports one. To load more rows as they come into view, observe them with an `IntersectionObserver`, whose thresholds and `rootMargin` work as they do on the web.

Each row needs a `tag` for `bind:scrollid` to hold the tag of the row at the top of a scrolling `div` or an `sn-list` in your state. In a `div`, the rows are its children, or the children of the one stack inside it, and in an `sn-list` they're its rows. Setting `scrollid` to a row's `tag` scrolls that row to the top. When the user scrolls, `scrollid` changes to the `tag` of the row that ends up at the top, and `onscrollidchange` runs. Until the user scrolls, `scrollid` keeps the value you set, or `null`:

```svelte
<script lang="ts">
  let top: string | number | null = $state(null);
</script>

<button onclick={() => (top = 30)}>Jump to row 30</button>
<div class="overflow-y-auto" bind:scrollid={top}>
  {#each rows as row (row.id)}
    <p tag={row.id}>{row.title}</p>
  {/each}
</div>
```

For declarative focus, `input`, `textarea`, and the other form controls take a `focused` attribute and fire `onfocus` and `onblur`. Other elements do the same once they have `focusable`, which lets them take focus from a hardware keyboard. `bind:focused` keeps your state and the focus in sync in both directions:

```svelte
<script lang="ts">
  let name = $state("");
  let editing = $state(false);
</script>

<input type="text" bind:value={name} bind:focused={editing} />
{#if editing}
  <button onclick={() => (editing = false)}>Done editing</button>
{/if}
```

To track focus across several fields, give each field a `focusid` and bind `focus` on an element around them, like SwiftUI's `focused(_:equals:)`, where `focus` holds the `focusid` of the field that has focus, or `null` when none does. Set it to move focus, for example to the next field when the user presses Return, or to `null` to dismiss the keyboard. If you don't want to bind it, you can listen for `onfocusin` and `onfocusout` on the element around the fields instead. As in the DOM, they run when a field inside it gains or loses focus, with the field in `event.target`:

```svelte
<script lang="ts">
  let field: string | number | null = $state(null);
</script>

<form bind:focus={field}>
  <input
    type="text"
    focusid="email"
    placeholder="Email"
    onchange={() => (field = "password")}
  />
  <input
    type="password"
    focusid="password"
    placeholder="Password"
    onchange={() => (field = null)}
  />
</form>
```

Pressing Return in a text field ends editing, as usual in SwiftUI. To keep the keyboard up for the next entry, call `focus()` in `onchange`.

## Hardware keyboards

On an iPad with a keyboard attached, or an iPhone with one connected, people expect shortcuts and arrow keys to work. Give a `button` a `shortcut`, such as `cmd+s`, `cmd+shift+n`, or `escape`, and pressing the key triggers the button wherever focus is, and `shortcut="default"` makes the button the one that Return presses, while `shortcut="cancel"` makes it the one that Escape presses. Holding Command on iPad lists the shortcuts of the buttons in menus and toolbars.

`onkeydown` runs when the user presses a key while the element, or an element inside it, has focus, and again while the key repeats. Every element receives a `KeyboardEvent` with the DOM key name in `key`, such as `ArrowLeft`, `Enter`, or the character the key types, the modifiers in `shiftKey`, `metaKey`, `altKey`, and `ctrlKey`, and `repeat`, which is true while the key repeats. Without `keys`, the handler sees every key, and `keys` lists the keys the element handles by their short names, such as `left`, `return`, or `a`. The element handles those keys, and every other key passes on to the elements around it, unless the handler calls `preventDefault()`, which handles it too. A field has focus while the user types in it, but any other element needs `focusable` and `focused` or the `focus()` method of its `bind:this` handle to give it focus:

```svelte
<script lang="ts">
  let position = $state(0);
  let active = $state(false);
</script>

<hstack
  focusable
  bind:focused={active}
  keys={["left", "right"]}
  onkeydown={(event) => (position += event.key === "ArrowRight" ? 1 : -1)}
>
  <p>Position {position}</p>
</hstack>
<button onclick={() => (active = true)}>Use the arrow keys</button>
```

`onsubmit` on a container runs when the user presses Return in any text field inside it, so a form can save once for all of its fields. `submitscope` keeps the Return key in the fields inside an element from reaching the `onsubmit` of the elements around it, such as a search field inside a form.

## Drag and drop

`draggable` lets the user touch and hold an element and then drag it onto another element, as with HTML drag and drop. `ondragstart` on the dragged element puts the data to carry in `event.dataTransfer` with `setData(format, data)`, and `ondrop` on the element underneath reads it with `getData(format)`, along with the position where it landed in `offsetX` and `offsetY`. Text and links that the user drags in from another app, such as Safari, arrive as `text/plain` (data in `text/plain` also drops into other apps as text). `ondragenter` runs when a drag moves over the element and `ondragleave` when it leaves or drops, so the element can highlight itself:

```svelte
<script lang="ts">
  const tasks = ["Groceries", "Taxes"];
  let done: Array<string> = $state([]);
  let isTargeted = $state(false);
</script>

{#each tasks as task (task)}
  <p
    padding
    background="yellow"
    radius={8}
    draggable="true"
    ondragstart={(event) => event.dataTransfer?.setData("text/plain", task)}
  >
    {task}
  </p>
{/each}
<vstack
  padding
  background={isTargeted ? "mint" : "secondarySystemBackground"}
  ondragenter={() => (isTargeted = true)}
  ondragleave={() => (isTargeted = false)}
  ondrop={(event) => done.push(event.dataTransfer?.getData("text/plain") ?? "")}
>
  <p>Done: {done.join(", ")}</p>
</vstack>
```

To carry an object, store it as JSON with `setData("application/json", JSON.stringify(task))` and read it back with `JSON.parse()`. `draggable={editing}` lets the user drag tasks only while editing, and iOS shows the element itself under the finger during a drag. To show something else, put an `sn-drag-image` inside the element, with the view you want to show as its children.

Dragged values travel as the `dev.sveltenative.value` type, which conforms to JSON, and apps made with `sveltenative create` declare it in their Info.plist. In an app you set up yourself, add a `UTExportedTypeDeclarations` entry with `UTTypeIdentifier` set to `dev.sveltenative.value` and `UTTypeConformsTo` set to `public.json`, and `sveltenative doctor` warns when an app uses `draggable` without it.

## Transitions and animation

Svelte's `transition:`, `in:`, and `out:` directives work with `fade`, `fly`, `scale`, `slide`, and `blur` from `svelte/transition`, and `animate:flip` works in a keyed `{#each}` block. `svelteNativePreprocess()` turns them into the attributes below, as [Svelte features](svelte-features.md#what-sveltenativepreprocess-translates) explains. The `transition`, `in`, and `out` attributes give you all of SwiftUI's transitions, and they work on any element:

```svelte
{#if saved}
  <p transition={["scale", "opacity"]} animation="bouncy">Saved!</p>
{/if}

{#if expanded}
  <vstack
    in={{ move: "top" }}
    out="opacity"
    animation={{ type: "easeOut", duration: 250 }}
  >
    <p>Details</p>
  </vstack>
{/if}
```

- `transition` plays when the element is added and when it's removed, while `in` plays only when it's added, and `out` only when it's removed, the way Svelte's directives do.
- A transition is one part, or an array of parts that play together, as in `["scale", "opacity"]`, and the parts are `opacity`, `scale`, `slide`, `blur`, `move`, and `push`. To pick the edge that `move` or `push` uses, write `{ move: "top" }` or `{ push: "leading" }`, with an edge of `top`, `bottom`, `leading`, or `trailing`. Without an edge, `move` comes from the bottom and `push` from the trailing edge. `scale` grows the element from nothing, and `{ scale: 0.95 }` grows it from 95% of its size instead, and Svelte's `scale` with a `start` option becomes the same part. In debug builds, a part Svelte Native doesn't know prints a warning.
- `animation` sets the curve: `default`, `linear`, `easeIn`, `easeOut`, `easeInOut`, `spring`, `snappy`, `bouncy`, or `interactiveSpring`. `interactiveSpring` is a short spring meant for animations that follow a gesture, such as a drag. For more control, pass an object whose `type` is the curve, `duration` and `delay` are in milliseconds, and `bounce` goes from -1 to 1 for the spring curves. It also takes `speed`, `repeat` (a count, or `true` to repeat forever), and `autoreverses`.
- To describe a spring by its physics instead of its duration and bounce, give `stiffness` and `damping`, and optionally `mass`, which defaults to 1. These use SwiftUI's units, so `{ stiffness: 170, damping: 15 }` is a lively spring and a higher `damping` settles it sooner. Without a `type`, these options make a `spring`, and they replace `duration` and `bounce` on any spring curve, while other curves ignore them. Svelte's `spring` from `svelte/motion` takes `stiffness` and `damping` from 0 to 1, so its values don't carry over.
- `animation` also sets the curve that `animated` uses when a container's children change.
- `onintroend` runs when an element's `transition` or `in` finishes playing, while `onoutroend` runs when its `transition` or `out` finishes. Use `onoutroend` to wait until an element has left the screen, for example to call a callback that removes a toast. When the transition doesn't animate, such as with `animation={false}`, the handler runs right away, and `onoutroend` runs even though the element is already gone. Only the element that was removed gets it, not the elements inside it, and an element without a transition never gets either event.

To set your own easing, use `type: "timingCurve"` with `curve`, which takes the four control points of a cubic Bézier, as in CSS. `curve: [0.4, 0, 0.2, 1]` is the standard ease-in-out curve, and the same object works for `animation`, `in`, `out`, and `withAnimation`. Set `disablesanimations` on an element to stop its changes from animating, including changes that a surrounding `withAnimation` makes.

A button can show feedback while it's pressed or while the pointer is over it. Set `pressed` or `hovered` on the `button` to an object with any modifier, such as `background`, `radius`, `border`, `shadow`, `colormultiply`, `scale`, `opacity`, `brightness`, or `color`. Each value replaces the same attribute on the button's direct children while that state is active, and a value of `false` removes it, for example, `shadow: false` removes a child's shadow. Any element inside the button can also set its own `pressed` or `hovered`, which applies to that element alone while the button is in that state. For example, `<p pressed={{ color: "red" }}>` changes the text's color while the button is pressed, and a `<background>` child can drop its shadow with `pressed={{ shadow: false }}`, and an element's own values win over the button's. The state's `animation` plays when the state starts, and again when it ends unless the state that follows sets its own, so a press fades in and out on the same curve, and without `animation`, the change uses SwiftUI's default animation. The press state comes from the button style, so it does not wait for a message to go to Svelte and back. A button with feedback anywhere in its label uses this press styling in place of its `variant`, so draw its chrome with the label's own modifiers.

Elements other than buttons have the same states, and an element with an `onclick` or `onpointerdown` handler, or with the `longpress` attachment, tracks presses and the pointer itself, so `pressed` and `hovered` work on it and on anything inside it, and its handlers still run, as when `<vstack onclick={open} pressed={{ scale: 0.97 }}>` shrinks a card while it's held, and `hovered` works on any other element too and follows the pointer over it. `pressed` needs something that tracks presses, so on an element without one it never applies, and debug builds print a warning.

On iPad with a pointer and on Apple Vision Pro, `hovereffect` sets the system effect that plays while the pointer or the user's gaze is over an element. `highlight` turns the pointer into a highlighted shape behind the element, `lift` slides the pointer under the element and raises it with a shadow, and `automatic` lets the system pick one for the element. `hovereffect={false}` turns off the effect that buttons and other controls show by default. Unlike `hovered`, the effect is drawn by the system, and on a Mac `hovereffect` does nothing.

Two more modifiers cover effects that button feedback often needs: a `boxshadow` layer with `inset: true` gives a pressed-in look, such as `pressed={{ boxshadow: { inset: true, y: 2, blur: 6, color: "light-dark(#00000026, #00000080)" } }}`, where `light-dark()` gives the shadow a stronger color in dark mode. `lighten` brightens an element by multiplying its colors by one plus the amount that you give, like CSS's `brightness()` filter. For example, `hovered={{ lighten: 0.125 }}` lightens a row when the pointer is over it.

Shared-element transitions take two steps: first, put `namespace` on a container, such as a `vstack`, and give the elements that trade places inside it the same `matchedid`. When one replaces the other in a state change wrapped in `withAnimation`, the element animates from its old frame to its new one. Use this to move a thumbnail into a detail view or a badge into a larger one.

A pushed `sn-screen`, a sheet, or a full-screen cover can zoom out of the element that opened it, the way Photos opens a photo, once you mark that source with `matchedtransitionsource` and an ID and set `navigationtransition={{ zoom: id }}` to that ID on the screen or `dialog` it opens. When the screen goes away, it zooms back into the source and rounds its corners to the source's `radius`, and the swipe back follows the user's finger. You don't need a `namespace`, but each source on screen needs its own ID, and this works on iOS 18 and later only, while other platforms use the standard transition.

```svelte
<sn-stack onpop={() => (selected = null)}>
  <sn-screen title="Trips">
    {#each trips as trip (trip.id)}
      <button onclick={() => (selected = trip)}>
        <img
          src={`asset:${trip.photo}`}
          radius={16}
          matchedtransitionsource={trip.id}
        />
      </button>
    {/each}
  </sn-screen>
  {#if selected}
    <sn-screen
      title={selected.name}
      navigationtransition={{ zoom: selected.id }}>…</sn-screen
    >
  {/if}
</sn-stack>
```

`contenttransition` animates a change to the text or symbol inside an element instead of the element itself. `contenttransition="numeric"` on a `p` rolls each digit of a counter, and when the text is a number, the digits roll up as it grows and down as it shrinks. `contenttransition="symbol"` on an `sn-icon` swaps one symbol for another with the replace effect when its `name` changes, and `interpolate` blends the glyphs of the old and new text, while `opacity` crossfades them. A `p` or `sn-icon` with `contenttransition` animates its own changes using its `animation` curve, so `<p contenttransition="numeric">{count}</p>` animates each time `count` changes, without needing `withAnimation`. On a stack or a `button`, it sets the transition for the text and symbols inside, which animate when you wrap the change in `withAnimation`.

### Phases and keyframes

`phases` and `keyframes` play an animation that Swift runs on its own, so no JavaScript runs on each frame, and `phases` steps through a list of effect values, like SwiftUI's `phaseAnimator`. Each step sets `opacity`, `scale`, `blur`, `rotation`, `x`, `y`, or `brightness`; its `animation` sets the curve leading into it. An array loops while the element is on screen, and `{ steps, trigger }` runs through the steps once each time `trigger` changes, so this button bounces on every tap:

```svelte
<button
  onclick={() => taps++}
  phases={{
    steps: [
      {},
      { scale: 1.3, animation: "snappy" },
      { scale: 1, animation: "bouncy" },
    ],
    trigger: taps,
  }}>Like</button
>
```

`keyframes` gives each effect its own track, like SwiftUI's `keyframeAnimator`, and a track is an array of `{ value, duration, curve }` keyframes, with the duration in milliseconds. `curve` is `cubic` by default, `linear`, `spring`, or `move`, which jumps to the value. The tracks play at the same time, once for each change of `trigger`, or in a loop without one, as in `keyframes={{ x: [{ value: -8, duration: 60 }, { value: 8, duration: 120 }, { value: 0, duration: 60 }], trigger: errors }}`, which shakes a field when `errors` changes. The effects apply on top of the element's own modifiers, and the first step of `phases` should match how the element looks at rest.

### Animating a state change

To animate everything that one state change does to the screen, wrap the change in `withAnimation`, the way you would in SwiftUI:

```svelte
<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  let count = $state(0);
</script>

<button onclick={() => withAnimation(() => count++, "bouncy")}>Add one</button>
<progress value={count} max={10} />
```

- `withAnimation` runs the callback, flushes the updates it causes right away, and sends them to SwiftUI inside an animation so that changed attributes, text, and added or removed elements all animate together; updates that were already waiting go out first, without animation.
- The second argument takes the same values as the `animation` attribute, which you can leave out for SwiftUI's default animation or set to `false` to turn animations off for that change.
- The third argument is a callback that runs once the animation has finished, like the completion handler of SwiftUI's `withAnimation`. When the change doesn't update the screen, it runs right after the call returns.
- It returns whatever the callback returns, and it animates only the changes made synchronously in the callback, so for async work, call `withAnimation` again once the data arrives.
- A `withAnimation` that runs while another one is applying its changes, for example from an `$effect` that the outer change triggers, waits until those changes have gone out. Its callback then runs with its own animation, the way an `onChange` animation in SwiftUI applies on top of the change that triggered it, and the inner call returns `undefined`.
- Call it from event handlers, timers, and other callbacks, not from inside `$derived`.

## Header, footer, label, background, and overlay

Where SwiftUI takes a view builder, Svelte Native takes a child element with the builder's name. Its children become the view, so a header can hold a symbol, a badge can sit over an image, and a snippet can fill any of them:

```svelte
<script lang="ts">
  const avatar = "https://github.com/sveltejs.png";
</script>

{#snippet heading(text: string)}
  <hstack spacing={6}
    ><sn-icon name="sf:iphone" />
    <p>{text}</p></hstack
  >
{/snippet}

<sn-section>
  <header>{@render heading("This device")}</header>
  <!-- rows -->
  <footer><p>Updated just now</p></footer>
</sn-section>

<zstack>
  <img src={avatar} width={48} height={48} />
  <overlay alignment="bottomTrailing">
    <sn-icon name="sf:checkmark.seal.fill" label="Verified" />
  </overlay>
</zstack>
```

| Element                 | Goes inside  | SwiftUI                                                                                                                                                  |
| ----------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `header`, `footer`      | `sn-section` | `Section`'s `header` and `footer`                                                                                                                        |
| `label`                 | `select`     | `Picker`'s `label`                                                                                                                                       |
| `background`, `overlay` | Any element  | `.background(alignment:)` and `.overlay(alignment:)`. `alignment` is `center` (the default), an edge such as `top`, or a corner such as `bottomTrailing` |

The slot elements aren't laid out with the other children, and a `header` or `footer` element replaces the attribute of the same name, while `background` and `overlay` draw behind or in front of the element at its size.

Inside a `select`, the children of its `label` become the title of the row, so put modifiers on those children rather than on the `label` itself.

## Presentations, toolbars, and swipe actions

These elements attach to the element around them, the way their SwiftUI modifiers do, instead of drawing where they appear:

- A `dialog` is presented while it has `open`, as in HTML, so you show and hide it with `bind:open`, or with `showModal()` and `close()` on the handle from `bind:this`. It can go anywhere in your markup, even inside a list row or a component: Svelte Native presents it from the nearest `sn-screen`, `sn-tab`, or `dialog` around it, or from the root of the app. When the user swipes it away or taps outside it, it fires `cancel` and then `close`, and `bind:open` sets your state to `false`. [Presentation rules](#presentation-rules) covers where each style opens from and what happens when two are open at once.
- A `dialog` opens as a sheet, and `presentation="full-screen"` covers the whole screen and never closes with a swipe. `presentation="popover"` points at the element it's in, so put a popover inside the `button` that opens it. On iPhone, a popover opens as a sheet unless you set `adaptation="popover"`, and a popover is as wide as its content, so give long text a `width`.
- `role="alertdialog"` shows the dialog as an alert, using its first heading as the title, its `p` children as the message, its `input` children with a text or password type as the fields to type in, and its `button` children as the actions. `bind:value` works on those fields as it does anywhere else, so an alert can ask for a name or a password, and any of its buttons closes it and fires `close`. With `presentation="sheet"` as well, it opens as an action sheet that points at the element it's in, without fields.
- Sheets, popovers, and inspectors take `detents`, the heights the user can drag them to: `medium`, `large`, `{ fraction }` for a fraction of the screen, such as `{ fraction: 0.25 }`, or `{ points }` for a height in points, such as `{ points: 300 }`. `dragindicator="visible"` shows the handle, `closedby="none"` keeps the user from swiping it away, `backgroundinteraction` lets the user keep using the screen behind it (`true`, or a detent such as `{ fraction: 0.25 }` to allow it only up to that height), and `cornerradius` rounds its corners.
- A sheet also takes `sizing`, its size on iPad and Mac: `page`, `form` for a smaller size that fits a form, or `fitted` for the size of its content. Sheets, popovers, and inspectors take `contentinteraction`: with `scrolls`, a swipe on scrolling content scrolls it, and with `resizes`, the same swipe first moves the sheet between its detents.
- `confirmdismiss` on a sheet or popover asks your code before the user swipes it away or taps outside it: the dialog stays open and fires `cancel`, and it closes unless your `oncancel` handler calls `preventDefault()`. Set it only while there are unsaved changes, and open an action sheet from the handler to ask the user. Your own buttons, such as a Cancel button in the toolbar, still close the sheet without asking, so if you need to ask there, you have to do it yourself.

```svelte
<script lang="ts">
  let { open = $bindable() }: { open: boolean } = $props();
  let draft = $state("");
  let asking = $state(false);
</script>

<dialog
  bind:open
  confirmdismiss={draft !== ""}
  oncancel={(event) => {
    if (draft === "") return;
    event.preventDefault();
    asking = true;
  }}
>
  <form>
    <input type="text" placeholder="Note" bind:value={draft} />
  </form>
  <dialog bind:open={asking} role="alertdialog" presentation="sheet">
    <h2>Discard this note?</h2>
    <p>The note hasn't been saved.</p>
    <button role="destructive" onclick={() => (open = false)}>Discard</button>
    <button role="cancel">Keep editing</button>
  </dialog>
</dialog>
```

- An `sn-inspector` opens as a column beside the content on iPad and as a sheet on iPhone; put it inside an `sn-screen` and set `columnwidth` to a width or to `{ min, ideal, max }`.
- An `sn-screen` takes options for its bars, where `subtitle` shows a line under the title on iOS 26, `titledisplaymode` is `automatic`, `inline`, or `large`, and `backbuttonhidden` hides the back button. `navbarvisibility` and `tabbarvisibility` take `visible`, `hidden`, or `automatic`, and `navbarbackground` fills the navigation bar with a color or a material. `containerbackground` fills the whole screen behind its content, including under the bars, with a color, a gradient such as `mint.gradient`, or a material, and you can set it on an `sn-stack` to give every screen in the stack the same background. An `sn-list` or `form` draws its own background on top, which is why you set `scrollcontentbackground="hidden"` on it to let the container background show through.
- An `sn-toolbar` inside an `sn-screen` adds its children as toolbar items, and its `placement` picks where they go: `trailing` (the default), `leading`, `principal` (in place of the title), `bottom`, `keyboard`, or the semantic placements `primaryAction`, `secondaryAction` (in the More menu), `confirmationAction`, `cancellationAction`, `destructiveAction`, `navigation`, and `status`. An `sn-toolbar` also works inside any other element, such as a dialog or a section of a page, and attaches to that element. For example, an `sn-toolbar` with `placement="keyboard"` next to an `input` in a `vstack` shows its bar above the keyboard while the field has focus. An `sn-menu` in a toolbar opens as a menu, and on iOS 26 an `sn-toolbar-spacer` between two toolbars with the same `placement` separates their items, with a fixed gap or with `variant="flexible"` to push them apart. On iOS 26 the floating tab bar covers the bottom bar, so set `tabbarvisibility="hidden"` on a screen that has a bottom toolbar.
- `toolbarrole` on an `sn-screen`, or on any element inside one, sets the role of its toolbar. `editor` suits a document editor and, on iPad, moves the title to the leading edge to make room for `secondaryAction` items in the center. `browser` also moves the title to the leading edge on iPad, while `navigationStack` and `automatic` keep the standard layout. When a narrow screen can't fit every item, `visibilitypriority` on an `sn-toolbar` controls which of its items stay in the bar, with `high` items staying longest and `low` items moving into the More menu first (requires iOS 27 or later).
- Set `customizationid` on an `sn-toolbar` to let the user rearrange and remove its items on iPad, and give each item an `id` so that the user's choices stay with it when you change the toolbar. Toolbars that share a `customizationid` form one customizable toolbar whose choices SwiftUI saves under the `customizationid`. An element can have only one customizable toolbar, so if its toolbars use different IDs, only the first ID becomes customizable, and toolbars with any other ID behave like ordinary toolbars.
- An `sn-swipe-actions` inside a list row adds its buttons as the row's swipe actions.
- An `ios:scene-accessory` inside any element gives the system content that it can show outside the app's window. With `variant="external"` (the default), the system can show its children on an external display or over AirPlay without letting the user interact with them, and with `variant="camera"` on iOS 27.1 and later, it can show them while the app captures from the camera, such as a teleprompter the person on camera reads. The system decides when the accessory appears, so the app must work without it. `onavailabilitychange` runs with `true` when the system can show it and `false` when it no longer can, and `enabled` (or `bind:enabled`) turns it off; it needs iOS 27 or later and does nothing on other platforms.
- An `sn-context-menu` inside any element opens its children as a menu when the user touches and holds the element (or right-clicks it on the Mac), and it takes the same items as an `sn-menu`: buttons, toggles, pickers, dividers, sections, and nested menus. Give it a child with `slot="preview"` if you want a custom view above the menu in place of the element itself. On the web, it opens as a popover at the pointer on the element's `contextmenu` event, with no preview shown.

```svelte
<script lang="ts">
  let items: Array<string> = $state(["Milk", "Eggs"]);
  let confirming = $state(false);
</script>

<sn-stack>
  <sn-screen title="Groceries">
    <sn-list>
      {#each items as item (item)}
        <p>{item}</p>
      {/each}
    </sn-list>

    <sn-toolbar>
      <button onclick={() => (confirming = true)}>Clear</button>
    </sn-toolbar>

    <dialog bind:open={confirming} role="alertdialog">
      <h2>Clear the list?</h2>
      <p>This can't be undone.</p>
      <button role="cancel">Cancel</button>
      <button role="destructive" onclick={() => (items = [])}>Clear</button>
    </dialog>
  </sn-screen>
</sn-stack>
```

A sheet or full-screen cover can set its background with `presentationbackground`, which takes a color, material, or gradient. It also takes `clear` for no background, or `{ glass: "regular" }` for a Liquid Glass background, and the glass variant `clear` is also available; before iOS 26, the glass background falls back to a material. A sheet's detents can be a height in points, such as `detents={[320]}`, so a drawer can fit its content.

### Presentation rules

- A sheet, full-screen cover, alert, or `sn-inspector` opens from its host, which is the nearest `sn-screen`, `sn-tab`, `dialog`, or `sn-inspector` around it or the root of the app, while a popover and an action sheet open from the element they're directly inside.
- A host shows one open dialog of each style: when two sheets are open under one host, the one rendered first shows and the second waits until the first closes, and debug builds print a warning about it. An element uses only its first open popover, its first open action sheet, and the first picker of each kind.
- In a compact width, such as on iPhone, an `sn-inspector` opens as a sheet, so it takes turns with the sheets under the same host.
- A host opens nothing until it's on screen, so a sheet in a screen's first render opens once the screen has appeared.
- A sheet inside another sheet opens on top of it, because the first sheet is its host.
- When the user dismisses a dialog, it fires `cancel` and then `close`, and with `bind:open` your state updates on its own, while an `sn-inspector` runs `onpresentedchange` with `false` instead and `bind:presented` updates your state.

### Dialogs you draw yourself

For a dialog with your own design, such as a card in the middle of the screen, call `present()` from `@sveltenative/swiftui/present` with a snippet, while a native `dialog` looks the way iOS draws it. Render one `Presenter` at the root of the app, above everything else, where it draws each presented snippet over a dimmed backdrop.

```svelte
<script lang="ts">
  import { present, Presenter } from "@sveltenative/swiftui/present";
  import ConfirmDiscard from "./ConfirmDiscard.svelte";

  let { children } = $props();
</script>

{#snippet discard()}
  <ConfirmDiscard />
{/snippet}

<zstack maxwidth="infinity" maxheight="infinity">
  {@render children()}
  <button
    onclick={() => present(discard, { onclose: () => console.log("closed") })}
  >
    Discard
  </button>
  <Presenter />
</zstack>
```

Inside the snippet, `getPresentation()` returns the dialog it's in, so the dialog's own buttons can close it:

```svelte
<script lang="ts">
  import { getPresentation } from "@sveltenative/swiftui/present";

  const presentation = getPresentation();
</script>

<vstack padding={20} background="secondarySystemGroupedBackground" radius={20}>
  <p font="headline">Discard this draft?</p>
  <button onclick={presentation.close}>Keep editing</button>
</vstack>
```

- `present()` returns the same object, with `close()`, `isOpen`, and `dismissible`, and a dialog closes when the user taps the backdrop or uses the VoiceOver escape gesture. Pass `dismissible: false` to keep it open until your code closes it, or set `presentation.dismissible` while it's open, for example while a form is saving.
- `onclose` runs after the dialog has finished animating away, so it's safe to start the next step there, such as navigating to another screen.
- A dialog can present another one, which shows on top of it, and closing a dialog also closes every dialog above it.
- while any dialog is open, `presentations.isPresenting` is true, and `presentations.stack` lists them from the bottom up.
- `Presenter` takes `scrim`, the backdrop's color or material, `transition` and `animation` for how dialogs come and go, and `label`, what VoiceOver reads for the backdrop, which is "Close" by default. By default, a dialog grows from 95% of its size and fades in over 200 milliseconds.
- `Presenter` draws over the content around it, but under native sheets and covers. To show a dialog over a sheet, put a `dialog` with `role="alertdialog"` inside the sheet, or present the sheet's content with `present()` as well.

## Files and photos

An `input` with `type="file"` draws a Choose File button, which shows the names of the picked files beside it, as a browser does. Tapping it opens the photo library when every type in `accept` is an image or video type, such as `image/*`, and the Files browser for anything else. `accept` takes MIME types such as `text/plain` or `image/*`, extensions such as `.csv`, and uniform type identifiers such as `public.json`, and `multiple` lets the user pick more than one file. With `capture`, an input that takes only images or videos opens the camera instead on a device that has one, which means the app's `Info.plist` then needs an `NSCameraUsageDescription`. The photo library runs outside your app, so the app doesn't need permission to read it; photos arrive as JPEG unless `accept` names `image/heic`.

Once the user picks files, `input` and `change` both run, with the files in `currentTarget.files` (a `FileList`), while `bind:files` keeps your state in sync with them. If the user closes the picker without picking anything, `cancel` runs instead. `click()` and `showPicker()` open the picker from your own code; inside a `form`, `FormData` gets one entry for each picked file.

The files are regular `File` objects, so `text()`, `arrayBuffer()`, `stream()`, and `slice()` work, and you can add them to a `FormData` or send them as a `fetch` body. Their bytes stay on disk until you read them, so a long video doesn't fill memory. To show a photo, pass `URL.createObjectURL(file)` as the `src` of an `img`, and call `URL.revokeObjectURL` once you no longer show it. To share a file, or a `File` or `Blob` you made, pass it to an `sn-share` as its `item`. The file keeps its name in the share sheet, in AirDrop, and in Save to Files.

To save a file to a folder the user picks, call `showSaveFilePicker()`, the File System Access API that Chromium browsers also have. It resolves with a `FileSystemFileHandle` once the user picks a name and a folder, or rejects with an `AbortError` when the user cancels. Write the contents through `createWritable()`; the file is saved when the stream closes.

```svelte
<script lang="ts">
  let photo = $state<string | null>(null);

  function show(files: FileList) {
    const file = files.item(0);
    if (file == null) return;
    if (photo != null) URL.revokeObjectURL(photo);
    photo = URL.createObjectURL(file);
  }

  async function save() {
    const handle = await showSaveFilePicker({ suggestedName: "Notes.txt" });
    const writable = await handle.createWritable();
    await writable.write("Buy milk");
    await writable.close();
  }
</script>

<input
  type="file"
  accept="image/*"
  onchange={(event) => show(event.currentTarget.files)}
/>
{#if photo != null}
  <img src={photo} downsample={240} width={240} height={240} fit="fill" />
{/if}
<button onclick={save}>Save the notes</button>
```

## Accessibility

Every element is a SwiftUI view, so VoiceOver, Voice Control, and Switch Control work without extra code. Controls read their own labels and values, `sn-icon` takes a `label`, and `img` takes an `alt`. The ARIA attributes, CSS properties, and accessibility attributes that follow adjust what assistive technologies hear and do on any element:

| Attribute                                          | SwiftUI                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `aria-label`, `aria-valuetext`, `aria-description` | `.accessibilityLabel`, `.accessibilityValue`, and `.accessibilityHint`. Without `aria-valuetext`, `aria-valuenow` gives the value                                                                                                                                                                 |
| `role`                                             | `.accessibilityAddTraits`: `button`, `link`, `img`, and `searchbox` add the trait of the same name, `heading` adds `.isHeader`, and `switch` and `checkbox` add `.isButton` and `.isToggle`, as a SwiftUI `Toggle` has                                                                            |
| `role="heading"` with `aria-level`                 | `.accessibilityHeading`, with a level from `1` to `6`, or no level without `aria-level`                                                                                                                                                                                                           |
| `role="slider"`                                    | A native `Slider` stands in for the element in the accessibility tree, with a range from `aria-valuemin` to `aria-valuemax` (0 to 100 by default). When VoiceOver adjusts the value, each step reaches `onkeydown` as one `ArrowUp` or `ArrowDown`, as the keyboard does for a slider on the web. |
| `aria-selected`, `aria-pressed`, `aria-checked`    | `.isSelected` while `true`. `aria-pressed` and `aria-checked` also add `.isToggle`                                                                                                                                                                                                                |
| `aria-modal`                                       | `.isModal`                                                                                                                                                                                                                                                                                        |
| `aria-hidden`                                      | `.accessibilityHidden` while `true`                                                                                                                                                                                                                                                               |
| `reading-order` in `style`                         | `.accessibilitySortPriority` with the sign flipped, so VoiceOver reads lower values first, as in CSS                                                                                                                                                                                              |
| `a11yinputlabels`                                  | `.accessibilityInputLabels`: the names that Voice Control accepts for the element                                                                                                                                                                                                                 |
| `a11ytraits`, `a11yremovetraits`                   | `.accessibilityAddTraits` for the traits that have no ARIA role or state, such as `startsMediaSession`, and `.accessibilityRemoveTraits`, with names such as `button`, `header`, `selected`, or `toggle`                                                                                          |
| `a11ychildren`                                     | `.accessibilityElement(children:)`. `combine` merges the children into one element, `contain` groups them under the element, and `ignore` hides them behind the element's own label                                                                                                               |
| `a11yactions`, `ona11yaction(name)`                | `.accessibilityActions`: custom actions that VoiceOver lists in its Actions rotor                                                                                                                                                                                                                 |
| `ona11yactivate`, `ona11yescape`, `ona11ymagictap` | `.accessibilityAction` for the default action, the escape gesture, and the magic tap                                                                                                                                                                                                              |
| `a11yfocused`, `ona11yfocusedchange(focused)`      | `.accessibilityFocused`: whether VoiceOver focus is on the element. `bind:a11yfocused` keeps your state in sync in both directions                                                                                                                                                                |
| `testid`                                           | `.accessibilityIdentifier`, for UI tests                                                                                                                                                                                                                                                          |

Because this row of star buttons is a `role="slider"`, VoiceOver reads it as one adjustable element, and users swipe up or down to change it:

```svelte
<hstack
  role="slider"
  aria-label="Rating"
  aria-valuenow={rating}
  aria-valuemin={1}
  aria-valuemax={5}
  aria-valuetext="{rating} of 5 stars"
  onkeydown={(event) => {
    if (event.key === "ArrowUp") rating = Math.min(5, rating + 1);
    if (event.key === "ArrowDown") rating = Math.max(1, rating - 1);
  }}
>
  {#each [1, 2, 3, 4, 5] as star (star)}
    <button onclick={() => (rating = star)}>
      <sn-icon name={star <= rating ? "sf:star.fill" : "sf:star"} />
    </button>
  {/each}
</hstack>
```

- The ARIA states take `true` or `false`, or the strings `"true"` and `"false"`, as they do on the web, so a bare `aria-hidden` with no value doesn't hide the element.
- `role` on a `button` keeps its own meaning, which is the SwiftUI button role such as `destructive`, and since a `button` is already a button to VoiceOver, give it `aria-pressed` to make it a toggle button.
- `testid` on a container applies to every element inside it, as `accessibilityIdentifier` does in SwiftUI. To give the container its own identifier and keep the identifiers of its children, add `a11ychildren="contain"`.
- To move VoiceOver to an element, such as the first result after a search or an error message after a failed save, set `a11yfocused` to `true`, or bind it to your state with `bind:a11yfocused`. When VoiceOver moves on, `ona11yfocusedchange` runs with `false` and a bound value is set to `false`, so setting it to `true` again moves focus back, and without VoiceOver running, the value has no effect.
- Custom rotors let VoiceOver users jump between related elements, such as the warnings in a long log. Set `a11yrotors` on a container to the names of its rotors, as in `a11yrotors={["Warnings"]}`, and set `a11yrotor="Warnings"` on each element inside it that belongs to that rotor, or an array of names for an element that belongs to more than one. VoiceOver reads each entry's `aria-label`, or its text if it has none, in the order the entries appear.
- `a11ylinkedgroup` links elements that belong together but sit apart on screen, such as a column header and the cells under it. VoiceOver moves between elements with the same `a11ylinkedgroup` as if they were next to each other.
- `announce(message)` from `@sveltenative/swiftui/app` makes VoiceOver speak a message, such as "Saved" after a background save, and pass `{ priority: "high" }` so that other speech can't interrupt it, or `{ priority: "low" }` to wait until current speech ends.
- `env` reports whether VoiceOver or Switch Control is running and whether the user turned on the related display settings, as [Device environment](environment.md) describes.

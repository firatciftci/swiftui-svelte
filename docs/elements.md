# Elements

The [element reference](reference.md) lists every element and the modifiers that all elements take, with the type of each attribute and an example. This page explains how the elements behave: the details that don't fit in a table, and the features that several elements share.

A few details:

- **Buttons.** `variant` is `automatic`, `borderless` (the default), `plain`, `bordered`, `prominent`, `glass`, or `glassProminent`. The two glass styles need iOS 26 and fall back to `bordered` and `prominent` on earlier versions. On a `borderless` or `plain` button, and on any button with pressed or hovered styles, `padding`, `background`, and the frame apply inside the button, so the whole padded area responds to taps, as padding on a `<button>` does on the web. On bordered, prominent, and glass buttons, they apply around the button, as SwiftUI's modifiers do. With `variant="automatic"`, a button in a list makes its whole row tappable. `role` is `destructive` or `cancel`, or on iOS 26, `confirm` or `close`. `bordershape` is `capsule`, `circle`, `roundedRectangle`, or a corner radius in points, and applies to bordered and glass buttons. With `repeat`, holding the button down fires `onclick` again and again, as a stepper does.
- **Toggles.** `variant="switch"` always draws a switch, and `variant="button"` draws a button that stays highlighted while it's on.
- **Hiding control labels.** `labelshidden` hides the built-in labels of the toggles, pickers, sliders, steppers, and date pickers inside an element, like SwiftUI's `labelsHidden`, so a layout can show its own `txt` next to the control: `<hstack><txt>Wi-Fi</txt><spacer /><toggle labelshidden checked={wifi}>Wi-Fi</toggle></hstack>`. Keep the text inside the control anyway, because VoiceOver still reads it. Set `labelshidden={false}` on an element inside to show its labels again.
- **Stacks.** `alignment` takes any of SwiftUI's alignment guides. On a `vstack` that's `leading`, `center`, `trailing`, `listRowSeparatorLeading`, or `listRowSeparatorTrailing`. On an `hstack` it's `top`, `center`, `bottom`, `firstTextBaseline`, or `lastTextBaseline`, which lines up text of different sizes. A `zstack` takes a corner or edge such as `topLeading`, or a baseline alignment such as `leadingFirstTextBaseline`. A `spacer` with `minlength` never shrinks below that many points.
- **Custom alignments.** To line up views in different stacks, such as the values in a column of label and value rows, give the outer stack a custom `alignment` whose name starts with two dashes, such as `--value`, and set `alignmentguide` on each view that should line up, like a custom `AlignmentID` in SwiftUI: `<vstack alignment="--value"><hstack><txt>Name</txt><txt alignmentguide={{ id: "--value", at: "leading" }}>Ada</txt></hstack>…</vstack>`. `at` is an edge or the center, or a number of points from the view's leading or top edge. A view without a guide lines up its leading or top edge. `alignmentguide` can also move a built-in alignment: in a `vstack` with `alignment="leading"`, `{ id: "leading", at: -16 }` indents a view by 16 points. To set up to four guides on each axis, pass an array.
- **Text.** `lines` caps the number of lines, and `truncation` picks where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`. `minscale` lets the text shrink to that fraction of its size before it truncates. `align` sets the alignment of wrapped text: `leading`, `center`, or `trailing`. `linespacing` adds points of space between lines, `tracking` adjusts the space between letters, and `selectable` lets the user select and copy the text.
- **Whitespace.** On the web, the browser collapses the line breaks and indentation inside text, and Svelte leaves that work to it, so `txt` does the same: every run of spaces, tabs, and line breaks becomes one space, and spaces at the start and end are dropped. This way, text that a formatter wraps across lines still reads as one line. Set `whitespace="pre-line"` to keep line breaks, which you'll want for text that users type, or `whitespace="pre"` to keep every space.
- **Fonts.** `font` picks a text style that follows Dynamic Type, such as `headline` or `caption`. `size` sets a fixed size in points instead, like `.system(size:)`, so it doesn't follow Dynamic Type. Use one or the other: on an element with both and no `fontname`, `size` wins, and development builds print a warning. `design` is `rounded`, `serif`, or `monospaced`, and `weight` goes from `ultraLight` to `black`. These work on any element and apply to all the text inside it.
- **Lazy stacks and grids.** `lazyvstack`, `lazyhstack`, `lazyvgrid`, and `lazyhgrid` create their children only as they scroll into view, so put them in a `scrollview`. Set `pinned` to `headers`, `footers`, or `both` to keep the header and footer of each `sn-section` on screen while its rows scroll by. A grid's `columns` (or `rows` for `lazyhgrid`) is a number of equal flexible columns, or an array of items: `{ fixed: 80 }` for a column 80 points wide, `{ min, max }` for a flexible column, or `{ adaptive: 80 }` to fit as many columns of at least 80 points as there's room for. Any item can also take `spacing` and `alignment`.
- **Grids.** A `grid` lays out `gridrow` children as a table whose columns line up across rows. `spacing` sets both gaps, and `hspacing` and `vspacing` set them separately. Inside a grid, any element takes `colspan` to span several columns, `columnalignment` to align its whole column, and `cellanchor` to place itself in its cell. An element that isn't in a `gridrow`, like an `hr`, spans the whole width.
- **Fitting content.** A `viewthatfits` shows the first child that fits in the available space. `axes` limits the check to `horizontal` or `vertical`.
- **Switching layouts.** An `anylayout` lays out its children as a `vstack`, `hstack`, `zstack`, or `flowstack`, picked by `layout`, like SwiftUI's `AnyLayout`. Switching between two stacks with `{#if}` creates the children again, which resets their state, and inside `withAnimation` they fade in rather than move. Changing `layout` keeps the same children and moves them, so `withAnimation(() => (wide = !wide))` with `layout={wide ? "hstack" : "vstack"}` slides each child from its place in the column to its place in the row. `spacing` and `linespacing` work as they do on the stacks. `alignment` takes a value such as `topLeading`: a `vstack` uses its horizontal part, an `hstack` its vertical part, a `zstack` both, and a `flowstack` the horizontal part for each row.
- **Two-part layouts.** An `ios:arrangement` lays out a `primary` and a `secondary` child for the space it gets, like SwiftUI's `ArrangementView` (iOS 27.1 and later). With `variant` at its default of `split`, the parts sit side by side when there's room (on the open iPhone Duo, for example) and stack one above the other on a narrow screen. `overlay` layers the primary part over the secondary one, like player controls over a video, and moves them side by side when there's room, and `axes` limits the split to `horizontal` or `vertical`. On a part, `ratio` sets its share of the split, `fixedsize` keeps it at its ideal size, `splitsize` sets its limits in points, `layoutpriority` sets which part gets sized first, and `overlayedge` sets the edge it moves to when an overlay splits. Each part's `onarrangementchange` receives `{ zindex, axis }`: `axis` is `horizontal`, `vertical`, or `null` when the parts overlap, and `zindex` is the part's layer in an overlay, with the front part at `1`. The library measures where the parts land to find `axis`, because SwiftUI's own `splitArrangementAxis` stays empty inside an `sn-stack`. Before iOS 27.1, and on Mac Catalyst, macOS, and visionOS, the parts sit in a stack that follows the size class, or in a `zstack` for `overlay`. Keep it out of an `sn-list`, `scrollview`, or `formview`, and don't put an `sn-stack`, `sn-split`, or `sn-tabs` inside it; SwiftUI doesn't support either, and development builds warn about both.

  ```svelte
  <ios:arrangement>
    <primary
      ratio={0.6}
      onarrangementchange={({ axis }) => (compact = axis === "vertical")}
    >
      <Player {compact} />
    </primary>
    <secondary>
      <Lyrics />
    </secondary>
  </ios:arrangement>
  ```

- **Groups.** A `group` applies its modifiers to each child without adding a container, a `groupbox` draws its children in a box, and an `sn-control-group` joins buttons into one control. A `disclosuregroup` shows its children when the user expands it, and its `expanded` attribute and `onexpandedchange` event work like a toggle's `checked` and `onchange`, with `bind:expanded` keeping it in your state. All three take a `title` or, for a custom view, a `label` child.
- **Layout and effects.** `offset` and `position` take `{ x, y }` in points. `offset` moves the element without changing the layout around it, and `position` places the element's center in its parent's coordinate space. `rotation` turns the element by a number of degrees around `rotationanchor`, and `scale` takes a number, or `{ x, y }` to scale each axis, around `scaleanchor`. Both anchors take a unit point such as `center` or `topLeading`. `clipshape` and `contentshape` take `rectangle`, `circle`, `capsule`, `ellipse`, a corner radius, an object with a radius for each corner (`topLeading`, `topTrailing`, `bottomLeading`, and `bottomTrailing`), or an SVG path as `{ d, viewBox }`. `clipped` cuts the element's content off at its frame, such as a child scaled past the element's edges. `border` takes a color or `{ color, width }`, and `shadow` takes a blur radius, or `{ color, radius, x, y }` with a radius of 4 points unless you set one. `boxshadow` draws CSS box shadows: one layer, or a list of layers with the first on top, each as `{ color, x, y, blur, spread, inset }`. A box shadow follows the element's shape, which is its `clipshape`, or a rectangle with the corners that `radius` sets, while `shadow` follows the element's content, such as the outline of text or a symbol. `blur` and `spread` work as they do in CSS, and a layer with `inset: true` is drawn inside the shape, above the background and below the content. A `maskview` child masks the element with its content. `ignoressafearea` is `true` for every edge, `keyboard` or `container` for only that region, an edge such as `top`, an array of edges, or `{ regions, edges }`. A `safeareainset` child pins its content to one `edge` of the element (`bottom` unless you set it) and insets the rest of the element's content to make room. That suits a bar under a scroll view. It also takes `alignment` and `spacing`. A `safeareabar` child works like a `safeareainset`, with the same `edge`, `alignment`, and `spacing`, and on iOS 26 and later the scroll view under it gets the scroll edge effect, which fades out the content that scrolls under the bar. Earlier iOS versions draw it as an inset. `backgroundextensioneffect` extends an element into the safe area around it, such as under the navigation bar, with a mirrored, blurred copy of the element. It only has an effect on iOS 26 and later.
- **Gestures.** `ontap` receives the tap's `{ x, y }` in the element's own coordinates, and `tapcount` sets how many taps it takes, such as `2` for a double tap. `onlongpress` fires after the user holds a finger down for `longpressduration` milliseconds. The default is 500 milliseconds. `ondrag` sends `{ phase, location, start, translation, velocity, predictedEnd }` as the finger moves. `phase` is `"changed"` while the finger moves and `"ended"` when it lifts. A drag starts once the finger moves `dragdistance` points, 10 by default. `onmagnify` sends `{ phase, magnification, velocity }` for a pinch, and `onrotate` sends `{ phase, degrees, velocity }` for a two-finger rotation. One two-finger gesture produces both, so a pinch usually reports some rotation too, and a rotation reports some magnification. Drags, pinches, and rotations are recognized alongside the element's other gestures, so a card can follow a drag while it scales. Velocities are per second. To move, scale, or rotate an element with its own gesture, put the handlers on a container that stays still and the `offset`, `scale`, or `rotation` on an element inside it. Otherwise the gesture measures the fingers against an element that is already changing under them. The `gesture` attribute controls what happens when this element and an element inside it both receive the same touch. With `{ priority: "normal" }` the element inside wins, with `"high"` this element wins, and with `"simultaneous"` both get it. Taps and long presses are `normal` by default, and drags, pinches, and rotations are `simultaneous`. On one element, a long press always wins over a tap, so holding a card never also counts as tapping it. `{ sequence: ["longpress", "drag"] }` holds back `ondrag` until `onlongpress` fires, so the user picks the element up and then drags it. The drag starts as soon as the finger moves after the long press, unless `dragdistance` says otherwise, and it ends with an `"ended"` phase when the finger lifts, even if the finger never moved.
- **Appearing and tasks.** `onappear` and `ondisappear` fire when SwiftUI shows and hides the element, which for a row in an `sn-list` happens as it scrolls into and out of view, so `onappear` on the last row can load the next page. `ontask` runs when the element appears, like SwiftUI's `.task`, and receives an `AbortSignal` that aborts when the element disappears, and you can pass the signal to `fetch` to cancel the request: `ontask={(signal) => load(signal)}`. Set `taskid` to run the task again whenever that value changes, and SwiftUI cancels the previous run first, so its signal aborts too; an error from a task whose signal has aborted isn't reported.
- **Haptics and environment overrides.** `sensoryfeedback` takes `success`, `warning`, `error`, `selection`, `increase`, `decrease`, `start`, `stop`, `alignment`, `levelChange`, or `impact`, or an object such as `{ weight: "light", intensity: 0.5 }` or `{ flexibility: "soft" }` for an impact. SwiftUI plays it each time `feedbacktrigger` changes, so pass the value whose change the user should feel. `colorscheme` forces light or dark mode on the element and everything inside it. `preferredcolorscheme` requests that the window, sheet, or popover that contains the element use that mode. `dynamictypesize` pins text to one Dynamic Type size, such as `xLarge`, or keeps it within `{ min, max }`. `scrolldismisseskeyboard` on a `scrollview`, `sn-list`, or `formview` sets whether scrolling hides the keyboard: `immediately`, `interactively`, `never`, or `automatic`; for buttons above the keyboard, use an `sn-toolbar` with `placement="keyboard"`.
- **Placeholders and privacy.** `redacted` draws the text and images inside an element as gray shapes, like SwiftUI's `redacted(reason:)`, so a list can show a loading skeleton with the same layout as the real rows: `redacted={loading ? "placeholder" : false}`. SwiftUI draws plain shapes, without a shimmer. `unredacted` keeps one element visible inside, such as a "Loading" label. `privacysensitive` marks private data, such as a card number. Only `redacted="privacy"` hides it, so use that on a screen that shouldn't show private details. A `placeholder` redaction leaves private elements visible. `redacted` takes `placeholder` (or a bare attribute), `privacy`, `invalidated`, or a list of them.
- **Liquid Glass.** On iOS 26 and later, `glasseffect` draws Liquid Glass behind the element, in a capsule unless you pick a shape. Write it as a bare attribute for regular glass, as `clear` or `identity`, or as an object: `{ variant, tint, interactive, shape }`, where `shape` takes the same values as `clipshape`, and earlier iOS versions draw the element without glass. Put elements with glass inside an `ios:glass-effect` so that SwiftUI renders them together and blends shapes that are closer than its `spacing`. Wrap them in one stack inside the container, because the container doesn't lay out its children. Inside a container, elements with the same `glassunion` share one glass shape, and `glassid` lets a shape morph into another one as elements appear and disappear.
- **Scrolling.** A `scrollview` scrolls vertically unless you set `axes` to `horizontal` or `both`. Set `snap="paging"` to stop on each screen-sized page, or `snap="view"` to stop at the start of each child of the stack inside it, like a carousel. `indicators={false}` hides the scroll bars, `bounce="basedOnSize"` only bounces when the content is larger than the view, and `anchor="bottom"` starts at the bottom, as a chat does. `scrollview` and `sn-list` both send `onscroll` with `{ x, y, width, height, contentWidth, contentHeight }`: the scroll offset from the top leading corner, the visible size, and the size of the content, all in points. `onscroll` runs at most 30 times a second, and always once more for the position where the scroll stops. It suits work like showing a header after the first screen. To change how an element looks as it scrolls, use `scrolltransition` or `parallax`, which run in Swift on every frame, and to load more rows as they come into view, use `onscrollvisibility`. To scroll from code, use a [ref](#element-refs-and-focus).
- **Sizing to the container.** `containerrelativeframe` sizes an element relative to the nearest container around it, such as a `scrollview`, an `sn-stack`, or the window, like SwiftUI's `containerRelativeFrame`. As a bare attribute, it makes the element as wide as the container. Set it to `vertical` or `both` to size the height too, or pass an object: `axes` picks the axes, `count` splits the container into that many columns with `spacing` points between them, `span` sets how many of those columns the element covers, and `fraction` scales the result. For instance, `{ fraction: 0.8 }` makes a page 80% as wide as its scroll view, and `{ count: 3, span: 2, spacing: 10 }` makes an element two columns wide in a three-column grid. With `alignment`, the content sits inside the element and the size includes its own padding and border. Pair it with `snap="view"` on the scroll view for a carousel whose next page peeks in from the edge.
- **Margins in scroll views.** `safeareapadding` adds space to the safe area around an element's content, like SwiftUI's `safeAreaPadding`, and takes the same values as `padding`. On a horizontal `scrollview`, `safeareapadding={{ horizontal: 20 }}` starts the first item 20 points in, in line with the screen's margins, and still lets items scroll to the edge. `padding` on the scroll view would cut them off 20 points early instead. `contentmargins` insets the content of a `scrollview` or `sn-list`, or of the ones inside the element, like SwiftUI's `contentMargins`, and keeps the scroll bars at the edge. It sets only the edges you give, so `contentmargins={{ top: 24 }}` keeps a list's default side margins.
- **Scroll effects.** `scrolltransition` changes an element as it scrolls into and out of view, like SwiftUI's `scrollTransition`, and `parallax` moves it relative to the scroll. Swift computes both on every frame, so no JavaScript runs while the user scrolls. Each effect of `scrolltransition` takes `[edge, identity]`, its value at the edge of the scroll view and its value in view. For example, `scrolltransition={{ opacity: [0, 1], scale: [0.8, 1] }}` fades and grows a card as it enters a carousel. The effects are `opacity`, `scale`, `blur`, `rotation`, `x`, `y`, and `brightness`. Pass three values, `[top, identity, bottom]`, to use different values at each edge. `animated` animates to the values when the element crosses `threshold`, the fraction of it that must be visible, instead of following the scroll. `parallax={{ factor: 0.2 }}` makes an element lag 20% behind the scroll, measured from the top of its scroll view. Set `axis: "horizontal"` in a horizontal scroll view.
- **Pull to refresh.** An `sn-list` or `scrollview` with an `onrefresh` handler lets the user pull it down to refresh. If the handler returns a promise, the spinner keeps spinning until the promise settles, so `onrefresh={async () => (items = await load())}` shows the new items as the spinner goes away. If the promise rejects, the spinner stops and the error shows up like any other error from your app. The handler receives an `AbortSignal` that aborts if the list or scroll view goes away before the refresh finishes, so pass it on to `fetch`.
- **Lists.** `variant` sets the list style: `plain`, `inset`, `grouped`, `insetGrouped`, `sidebar`, or `automatic`. To let the user select rows, give each row a `tag` and set `selection` on the `sn-list` to the selected row's `tag`, or `null` when nothing is selected. `onselectionchange` receives the new `tag` when the user selects a row; either one turns selection on. With `multiple`, `selection` is an array of tags, and `bind:selection` keeps the selection in your state. `editing` turns on edit mode, and `oneditingchange` reports when SwiftUI turns it on or off, and `bind:editing` binds it. An `sn-edit-button` in an `sn-toolbar` gives the user the standard Edit and Done button for the lists on its screen, so you don't need to build that toggle yourself, and each `sn-screen`, `sn-tab`, and presentation keeps its own edit mode.
- **Outlines.** Nested `disclosuregroup`s inside an `sn-list` make an outline, like SwiftUI's `OutlineGroup`. Render a tree with a snippet that calls itself for each item's children. Rows with a `tag` can be selected at any depth, and tapping a folder row without a `tag` expands it. An `sn-section` with `expanded` or `bind:expanded` collapses as a whole, and in a `sidebar` list the user collapses it from its header.
- **Tables.** An `sn-table` shows rows of data in columns, like SwiftUI's `Table`, and its `sn-table-column` children set each column's `title` and optional `width`, and each `sn-table-row` holds one cell element per column, in order. Give rows a `tag` and use `selection` or `bind:selection`, with `multiple` for several rows, just like an `sn-list`. Set `bind:sort` to make the headers sortable: the table reports `{ column, order }` and you sort your array. On iPhone and in other compact widths, a table shows only its first column, so put the most important content there.
- **Deleting and moving rows.** Put `ondelete` or `onmove` on an `sn-list` or an `sn-section` to let the user delete or reorder its rows, by swiping or in edit mode. `ondelete` receives the positions of the deleted rows among that element's children, and `onmove` receives `{ from, to }`: the positions of the rows that moved, and the position they moved to, counted before the move. Pass that straight to `move` from `@sveltenative/swiftui` to reorder your array the same way: `onmove={({ from, to }) => move(items, from, to)}`. Add `deletedisabled` or `movedisabled` to a row to keep it in place.
- **Rows.** Any element in a list takes `rowinsets` (a number, or `{ top, leading, bottom, trailing }` with `horizontal` and `vertical` as shorthands), `rowseparator` (`visible`, `hidden`, `automatic`, or a boolean), `rowseparatortint`, and `rowbackground`. On iOS 26, `indexlabel` on an `sn-section` adds a letter to the list's section index, the column of letters along the trailing edge that jumps to each section, and `sectionindex` on the `sn-list` shows or hides it.
- **Sizes.** Any element sends `onresize` with its `{ width, height }` in points when it first appears and whenever its size changes, so you can lay out by size without SwiftUI's `GeometryReader`. The host only reports scroll and size changes for elements that have a handler.
- **The fold and the camera.** Any element sends `onreservedregionschange` with the areas of the screen that the device reserves and that overlap the element: `division` for the fold of an open iPhone Duo, and `occlusion` for a camera, the Dynamic Island, or window controls. Each region has `kind`, `active`, `x`, `y`, `width`, `height`, and `margins`, in points in the element's coordinates, so you can move content away from the fold without reading the screen size. The element gets the list when it first appears and again whenever it changes. An element inside the safe area usually doesn't overlap the camera, so put the handler on an element with `ignoressafearea` to see it, or read `env.reservedRegions` for the whole screen. The list is empty before iOS 27.1.
- **Event handlers.** Handlers receive the new value itself, such as the text for `oninput` or the boolean for a toggle's `onchange`, rather than a DOM event. Because there's no event object, there's nothing to prevent or stop. To react to an event only once, keep a flag in your state and check it in the handler.
- **Text fields.** `oninput` fires on every keystroke. Set `debounce` to a number of milliseconds to wait until the user pauses typing instead, which helps when each change starts a search or a request. The field shows what the user types right away either way. Text that is still waiting is sent before any other event, so pressing Return, leaving the field, tapping a button, or closing the screen runs `oninput` first, and a Save button reads what the user typed. While the user composes text with an input method, such as Japanese or Chinese, the field shows the text being composed and waits until the user confirms it before `oninput` runs, so a handler that changes the text, such as one that uppercases it, doesn't break the composition. With `axis="vertical"`, the field grows as the user types more lines, up to `lines`, which is a maximum such as `4` or a range such as `[2, 4]`. `variant` is `plain` or `roundedBorder`.
- **Keyboards.** `textfield`, `securefield`, and `textarea` take `keyboard` to pick the keyboard (such as `email`, `url`, `number`, `decimal`, or `phone`), and `contenttype` to tell iOS what the text is (such as `email`, `username`, `password`, `newPassword`, or `oneTimeCode`), so it can offer AutoFill and passwords. `autocapitalize` is `never`, `words`, `sentences`, or `characters`, `autocorrect={false}` turns off autocorrection, and `submitlabel` names the Return key: `done`, `go`, `next`, `search`, `send`, and so on.
- **Number fields.** A `textfield` with a `format` edits a number. `format` is `number`, `integer`, `percent`, or `{ currency: "EUR" }` with an ISO currency code. With `percent`, the value is a fraction, so `0.5` shows as 50%. The field shows the value formatted in the user's locale. `value` is a number or `null`, and `oninput` receives the parsed number when the user presses Return or leaves the field, or `null` if they clear it. `bind:value` binds the number. When the user types something that isn't a number, such as `12abc`, `onreject` receives the text and the field shows the last number again.
- **Secure fields and text areas.** A `securefield` hides what the user types, which suits passwords, and a `textarea` edits many lines of text and scrolls; give it a `height`, and both work like a `textfield`, with `value`, `oninput`, `debounce`, and `focused`.
- **Selection.** A `textfield` or `textarea` reports the cursor and the selected text with `onselectionchange`, as a `{ start, end }` range of offsets into its value. The offsets count the way JavaScript string indices do, so `value.slice(start, end)` is the selected text, and `start` equals `end` when nothing is selected. Set `selection` to move the cursor or select text, such as `{ start: 0, end: value.length }` to select everything, or use `bind:selection` to keep your state in sync. An offset in the middle of an emoji or another character made of several code units moves to the start of that character. A `securefield` has no selection.
- **Images.** An `imageview` shows an image from the asset catalog with `name`, or a file in the app bundle with `file`, such as `file="photos/beach.jpg"`. It keeps the image's own size unless you set `fit` to `fit` or `fill` to scale it into its frame, `stretch` to fill the frame exactly, or `tile` to repeat it. `renderingmode="template"` draws it in the foreground color. VoiceOver reads an asset image's name unless you set `label`, and skips the image entirely with `decorative`. A `file` decodes in the background, so a large photo doesn't hold up the first frame, and an empty space the size of the image holds its place until it's ready. A file named with `@2x` or `@3x`, such as `logo@3x.png`, draws at that scale.
- **Remote images.** `asyncimage` loads `src` and scales it to fit its frame, or to fill it with `fit="fill"`. Give it a `width` and `height`. It shows a spinner while it loads, or the children of a `placeholder` element, and the children of a `failure` element if the image can't load. An empty `src`, or one that isn't a full URL such as `https://example.com/photo.png`, can't load either. `onload` runs once for each image that loads, and `onerror` runs once with the error message for each one that can't. Scrolling an image out of view and back runs neither again. Images download through the shared URL cache, which follows the server's caching headers. In a list that scrolls the same images in and out, set `cache="memory"` to keep the decoded images in memory as well, or set `cache="none"` to download the image every time. The decoded images share a budget of a sixteenth of the device's memory, up to 256 MB, and the least recently shown ones go first.
- **Web pages.** On iOS 26 and later, `webpage` shows the web page at `src`, such as `src="https://example.com"`, or the HTML you pass in `html`. Links and resources in `html` resolve against `baseurl`. When `src` or `html` changes, the new page loads and the old one stops. `onload` runs when the page finishes loading, with its `url` and `title`. `onerror` receives the error message when the page can't load, when `src` is missing or isn't a full `http` or `https` URL, and when you set both `src` and `html`. `contentbackground="hidden"` removes the page's white background, so the element's own background shows through. On earlier versions of iOS, the element stays empty and runs `onerror`.
- **Downsampling.** A photo decodes at its full size, even when it's shown in a small frame. Set `downsample` on an `asyncimage` or a file `imageview` to the longest side the image needs, in points, and it decodes at that size for the screen's pixel density instead: `downsample={120}` turns a 6000 by 4000 pixel photo into a 360 by 240 pixel image on a 3× screen.
- **Symbols.** Without a `label`, VoiceOver reads an `sn-icon` with SwiftUI's built-in description of the symbol. Set `label` to say what the icon does, especially on icon-only buttons: `<sn-icon name="sf:trash" label="Delete to-do" />`. `variant` adds variants like `fill` or `circle fill`, and `value` with a value from 0 to 1 fills a variable symbol such as `wifi` part of the way. `rendering` is `monochrome`, `hierarchical`, `palette`, or `multicolor`; with `palette`, `colors` lists up to three colors. `effect` animates the symbol: `bounce`, `pulse`, `variableColor`, `breathe`, `rotate`, `wiggle`, or `scale`. It repeats while `active` is true, which is the default. With a `trigger` value, it plays once each time the value changes instead, and `scale` scales the symbol up and back down. `appear` and `disappear` show and hide the symbol with an animation, like SwiftUI's appear and disappear symbol effects. With `effect="appear"`, the symbol draws itself in when it first shows up, and `active={false}` hides it until `active` turns `true` again. With `effect="disappear"`, the symbol is hidden while `active` is true, so write `active={isHidden}`. `effectscope` picks whether an effect animates the symbol's layers one after another, with `byLayer`, or the whole symbol at once, with `wholeSymbol`.
- **Labels and links.** An `sn-label` shows a `title` with an SF Symbol from `symbol`, an asset image from `name`, or the children of an `icon` element, and `variant` can show only the title or only the icon. A `linkview` opens `href` in the browser, and an `sn-share` opens the share sheet for its `item`, which can be a URL, text, a `File` or `Blob`, or an array of them. It takes an optional `subject` and `message`, and `preview` sets the title and image the share sheet shows for a single item; both use their children as the label, or `title` if you set it.
- **Forms.** `formview` gives a screen the grouped look of the Settings app, and you group its rows with `sn-section`, which shows an optional `header` above the rows and `footer` below them; `sn-section` works inside an `sn-list` too.
- **Tabs.** Give each `sn-tab` a `value`, and set `selection` on the `sn-tabs` to choose which tab is showing, and `onselectionchange` receives the `value` of the tab the user switches to. An `sn-tab` without a `value` is selected by its position, starting at 0. When tabs are added or removed before the selected one, the same tab stays selected, and `onselectionchange` runs with its new position. `badge` shows a number or a short label on the tab, which `0` or `""` hides. `role="search"` makes the tab the search tab, which iOS 26 sets apart at the end of the tab bar. Group tabs in an `sn-tab-group` with a `title`, and on iPad with `variant="sidebarAdaptable"` the user can open the tab bar as a sidebar, where each section is a group. Set `defaultplacement` to `sidebar` or `tabBar` to pick how a `sidebarAdaptable` tab view starts. On iPad the user can still switch, and on iOS 27 and later it also picks between the two on devices that show only one, though an iPhone in compact width keeps the tab bar. `variant="page"` turns the tabs into pages the user swipes between, with dots below them that `indexdisplay` shows (`visible`) or hides (`hidden`). On iOS 26, `minimize="onScrollDown"` shrinks the tab bar while the user scrolls. An `ios:tab-accessory` inside the `sn-tabs` adds a bar above the tab bar on iOS 26, such as a now-playing control. When the tab bar shrinks and the accessory moves into it, `onplacementchange` runs with `inline` so you can show less, and when the accessory moves back, it runs with `expanded`. An `ios:sidebar-bottom-bar` pins its children to the bottom of the iPad sidebar. Set `customizationid` on the `sn-tabs` to let the user rearrange and hide tabs with the sidebar's Edit button. Svelte Native saves their choices under that ID and finds each tab by its `value`. `defaultvisibility="hidden"` keeps a tab out of the tab bar until the user adds it, and `customization="reorderable"` or `customization="disabled"` limits what the user can change about a tab or a section.
- **Split views.** An `sn-split` shows its first child as the sidebar and its last child as the detail column, and with three children, the middle one is the content column. Each column is usually an `sn-screen`, or an `sn-stack` when it pushes screens of its own, and `columnwidth` on a column sets its width to a number or to `{ min, ideal, max }`. `visibility` is `all`, `doubleColumn`, `detailOnly`, or `automatic`, and `variant` is `automatic`, `balanced`, or `prominentDetail`. SwiftUI changes the visibility too, for example to `doubleColumn` when three columns don't fit, and `onvisibilitychange` reports the new value. On iPhone, the columns collapse into a stack, and `compactcolumn` (`sidebar`, `content`, or `detail`) picks the column that's showing, so set it to `detail` when the user picks an item. When the user goes back, `oncompactcolumnchange` receives the column they went back to, and `bind:visibility` and `bind:compactcolumn` bind both values.
- **Pickers.** Each `choice` is one option: its text is the title, its `value` is what `onchange` receives, and `symbol` adds an SF Symbol. `variant` is one of `automatic`, `menu`, `segmented`, `wheel`, `inline`, or `navigation`, and with `navigation` the options open on their own screen, so the picker has to be inside an `sn-stack`. Add `multiple` to let the user pick several options, where `value` is then an array and `onchange` receives the new array, in the order of the choices. A multiple picker shows its options as rows with checkmarks, or with `variant="menu"` or `variant="navigation"` (as a menu or a screen of rows), and `bind:value` binds the array, with the picked titles shown next to the label.
- **Multiple dates.** An `sn-date-picker` shows a calendar where the user taps days on and off. Its `value` is an array of days as `YYYY-MM-DD` strings, which don't depend on the time zone. `min` and `max` limit the days the user can pick, and they take a `Date` or an ISO 8601 string, like a `datepicker`'s, and a `YYYY-MM-DD` day works too.
- **Color pickers.** A `colorpicker` takes any color for `value` and sends the color the user picks to `onchange` as a hex string such as `#FF9500`, or `#FF950080` when it's partly transparent. Set `supportsopacity={false}` to hide the opacity slider.
- **Meters.** A `meter` shows `value` between `min` and `max` (which default to 0 and 1), with its children as its label. `current`, `minlabel`, and `maxlabel` add short text for the value and the ends, and `variant` is `circular`, `circularCapacity`, `linear`, or `linearCapacity`.
- **Labeled content.** A `labeledcontent` shows a `title` (or a `label` child) with a `value` on the trailing side, like a row in Settings. Without `value`, its children are the content.
- **Empty states.** An `sn-empty` fills the space with a `symbol`, a `title`, and a `description`, with its children as action buttons below them. With `variant="search"`, it shows the system's "No Results" message, mentioning `query` when you set it.
- **Menus.** An `sn-menu` opens a menu of its children when tapped, and its label is a `title` with an optional `symbol`, or a `label` child. Inside, use `button`, `toggle`, `picker`, `hr`, `sn-section` (to group items, with an optional `header`), and nested `sn-menu` elements for submenus. A `picker` in a menu shows its options in place; with `variant="menu"`, it becomes a submenu. With an `onprimaryaction` handler, a tap runs that handler and a long press opens the menu.
- **Tips.** An `ios:tip` shows a TipKit tip inline, and `popovertip` on any element shows one in a popover pointing at it. Both take a `Tip` object: an `id`, a `title`, and an optional `message`, `symbol`, and `actions`. TipKit remembers by `id` that the user closed a tip and doesn't show it again, even after the app restarts. Set `invalidated: true` once the user does what the tip suggests, and `ontipaction` runs with the `id` of the action the user tapped. The library calls `Tips.configure()` the first time it shows a tip, so call it yourself first, in Swift, to pass options.
- **Sliders and steppers.** A `slider` goes from `min` to `max`, which default to 0 and 1, and snaps to multiples of `step` when you set it. `oninput` fires while the user drags, and `onchange` fires when they let go. A `stepper` changes `value` by `step`, 1 by default, and stays between `min` and `max` if you set them.
- **Dates.** A `datepicker` takes a `Date` or an ISO 8601 string for `value`, `min`, and `max`, and `onchange` receives a `Date`. A `datepicker` holds a point in time, so its value is a `Date`, while an `sn-date-picker` holds whole days as `YYYY-MM-DD` strings. `components` is `date`, `time`, or `datetime`, the default, and `variant` is `automatic`, `compact`, `graphical`, or `wheel`.
- **Clocks and live dates.** A `datetext` shows a date as text, formatted for the user's locale and time zone. `date` sets how the date part is written (`numeric`, `abbreviated`, `long`, `complete`, or `omitted`), and `time` sets the time part (`shortened`, `standard`, `complete`, or `omitted`). `style` picks one of SwiftUI's date styles instead: `time`, `date`, `relative`, `offset`, or `timer`. The last three update by themselves, so `<datetext value={start} style="timer" />` counts up from `start` with no code of yours running. An `sn-timeline` redraws its children on a schedule that runs in Swift, like SwiftUI's `TimelineView`. A `datetext` inside it without a `value` shows the time of each tick, so `<sn-timeline><datetext time="standard" date="omitted" /></sn-timeline>` is a clock that ticks every second without any JavaScript running. `schedule` is `everysecond` (the default), `everyminute`, `animation` for every frame, or `{ periodic: seconds }`, and ticks land on whole intervals, so an `everyminute` clock changes as each minute starts; `paused` stops the ticks.
- **Progress.** A `progress` shows a bar filled to `value` out of `max`, which defaults to 1, or a spinner when there's no `value`. Its children are its label.
- **Attribute values.** Attributes reach Swift as JSON, so `null`, booleans, numbers, strings, arrays, and objects keep their types, and functions are never sent. A `Date` becomes an ISO 8601 string, a `BigInt` becomes a number, a `Map` becomes an object, and a `Set` becomes an array. `NaN`, `Infinity`, and `undefined` inside arrays become `null`, and `undefined` properties are dropped. An attribute set to `null` or `undefined` is removed. Where an element expects a number, a numeric string like `spacing="8"` works too. Where it expects a string, a number or boolean is converted. Where it expects a boolean (like `checked` or `animated`), the values `false`, `0`, `null`, and `"false"` are false, and anything else, including the empty string of a bare attribute, is true. Since a bare attribute arrives as an empty string too, `disabled={name}` disables the element even when `name` is `""`, unlike a JavaScript `if` check, which treats an empty string as false. Pass a boolean, such as `disabled={name === ""}`, when the value can be an empty string.
- **Error boundaries.** `<svelte:boundary>` works as it does on the web. When a child throws while rendering or in an effect, the boundary's `failed` snippet renders in its place. That snippet uses the same elements as the rest of your app. Calling `reset` tries the children again. Errors that a boundary catches don't show the debug error overlay.
- **Names.** `txt`, `button`, `sn-icon`, `imageview`, `sn-label`, `linkview`, `sn-menu`, `formview`, `sn-section`, `progress`, `circleshape`, `ellipseshape`, `pathshape`, `canvasview`, and `webpage` have these names because `text`, `button`, `image`, `symbol`, `label`, `link`, `menu`, `form`, `section`, `progress`, `circle`, `ellipse`, `path`, `canvas`, and `webview` are already HTML and SVG elements in `svelte/elements`, and their types can't be overridden. Two prefixes are short for long words that come up often: `nav` for navigation, as in `sn-stack` and `navbarvisibility`, and `a11y` for accessibility, as in `a11ylabel`. Every other name spells its words out, as in `hittestable`.

## Rich text

A `txt` inside another `txt` styles part of the text, the way a `<span>` does. The spans join into one SwiftUI `Text`, so the text wraps as a whole, and each span keeps its own `font`, `weight`, `color`, and `background` on top of the styles around it:

```svelte
<txt color="secondary">
  The counter is at <txt weight="bold" color="primary">{count}</txt>. Read the
  <txt href="https://svelte.dev" underline>docs</txt>.
</txt>
```

To use a font that isn't a system style, set `fontname` to the font's PostScript name, such as `Georgia-Bold`. With `size`, the font has that fixed size. With `font` as well, the size scales with Dynamic Type relative to that text style. Spans take `fontname` too. A custom font must be listed under `UIAppFonts` in the app's Info.plist. If no installed font has the name, SwiftUI falls back to the system font.

A custom font can also list fallbacks with `fontfallbacks`, an array of PostScript names. They're tried in order for characters that the `fontname` font doesn't have. For example, `fontfallbacks={["GeezaPro"]}` covers Arabic text in a Latin font. Without a fallback, SwiftUI picks a system font for those characters.

`textcase` draws text in `uppercase`, `lowercase`, or `capitalize`, which capitalizes the first letter of each word, like CSS `text-transform`. The elements inside inherit it, and `textcase="none"` turns it off again. `uppercase` and `lowercase` apply to all the text inside the element, button titles included, while `capitalize` applies to `txt` elements. Only the drawing changes: the text that Svelte holds keeps its own case.

`imagescale` sizes SF Symbols relative to the font, like SwiftUI's `imageScale`: `small`, `medium` (the default), or `large`. The elements inside inherit it, so `imagescale="large"` on an `hstack` enlarges every symbol in it, including the icons of labels and buttons.

Spans also take `italic`, `underline`, and `strikethrough`, and `href` turns a span into a link that opens in the browser. A span can turn a decoration back off with `underline={false}`.

A span can also take `ontap` and `onhover`, so a word or phrase responds on its own while the paragraph still wraps as one `Text`. This works for a `txt` inside a `txt`, and for inline HTML elements such as `span`, `a`, and `b` inside a `p`. The handler gets the span's bounds in window coordinates, along with the usual `x` and `y`, which are measured from the span's top-left corner: `rect` covers the whole span, and `rects` has one rectangle per line, so a span that wraps onto two lines has two. Use them to place a popover or a highlight next to the span:

```svelte
<txt>
  Look up
  <txt underline underlinestyle="dotted" ontap={(tap) => (anchor = tap.rect)}>
    sultan
  </txt>
  in the dictionary.
</txt>
```

Spans respond only to `ontap` and `onhover`; other gestures, such as `ondrag` and `onlongpress`, need their own element. When spans are nested, only the innermost span with a handler runs. VoiceOver lists each tappable span as an action on the text, named after the span's text.

`textreveal` draws only part of a `txt`, for text that types itself out or appears as it streams in. Set it to a value from 0 to 1, and the characters up to that point show, each one fading in as the progress passes it. Pass `{ progress, unit }` to reveal the text a `word` or a `line` at a time instead. Change the progress inside `withAnimation`, and the reveal animates to the new value:

```svelte
<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  let shown = $state(0);
</script>

<txt textreveal={{ progress: shown, unit: "word" }}>
  Every word fades in on its own.
</txt>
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
<txt
  markdown="Rendered by **[Svelte](https://svelte.dev)** as native _SwiftUI_."
/>
<txt markdown>Use `ref()` for **focus**.</txt>
```

Only inline Markdown works: bold, italic, strikethrough, code, and links. Headings, lists, and other blocks show up as plain text, and line breaks are kept. With `markdown`, nested `txt` elements are ignored.

Inside `txt`, the HTML inline tags style text the way a browser does by default. `strong` and `b` are bold, `em` and `i` are italic, `code` and `kbd` are monospaced, `del` and `s` are struck through, `ins` and `u` are underlined, `mark` is highlighted, `sub` and `sup` sit below and above the baseline, and `br` starts a new line. `a` with an `href` is a link, and `span` groups text without styling it. The block tags, such as `p`, `h1` to `h6`, `ul`, `ol`, `blockquote`, `pre`, and `table`, work outside `txt`. They're there mainly for Markdown, which is covered in [Libraries](libraries.md#mdsvex). An `svg` draws natively too, with the shapes, groups, and text inside it, so icons and charts from SVG work. The [element reference](reference.md#html-and-svg) lists each HTML and SVG element and the attributes it takes, and `svelte-check` reports any other element or attribute.

A `flowstack` lays its children out in rows and starts a new row when the next child doesn't fit, the way words wrap in a paragraph. Use it for tags, chips, and other items that have their own widths. Children keep their ideal size, so pair the flow with `fixedsize` on any child that shouldn't shrink. Set `spacing` for the gap between children in a row, `linespacing` for the gap between rows, and `alignment` to `center` or `trailing` to align each row.

A `reflowstack` puts its children in one row when their ideal widths fit, and stacks them in a column when they don't. Unlike `viewthatfits`, it lays out a single set of children, so an element inside it keeps its identity when the layout switches and can use a `matchedid` for a shared-element transition. In a column, each child gets at most the stack's width. Set `spacing` for the gap between children, and `alignment` for where they sit: its vertical part, such as `top`, applies to a row, and its horizontal part, such as `leading`, applies to a column. The default, `center`, centers children in both.

`baselineoffset` moves `txt` text up or down from the baseline in points, which is useful for footnote markers and fractions. `underlinestyle` (`solid`, `dotted`, or `dashed`) and `underlinecolor` change how an underline looks when `underline` is set. `monospaceddigit` gives the digits the same width, so a counter or a column of numbers doesn't shift as its value changes.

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

Some CSS names are also SwiftUI color names: `red`, `orange`, `yellow`, `green`, `teal`, `cyan`, `blue`, `indigo`, `purple`, `pink`, `brown`, `gray`, `white`, and `black`. Those names mean the SwiftUI color, which adapts to dark mode, so `red` isn't CSS's `#ff0000`. Write the hex value when you need the exact CSS color. `transparent` is the same as `clear`. CSS names are case-insensitive. Hues take `deg`, `grad`, `rad`, or `turn`, and `deg` is the default. `color()` takes the `srgb`, `srgb-linear`, and `display-p3` color spaces, and `lab`, `lch`, `oklab`, `oklch`, and `display-p3` colors keep the colors that lie outside sRGB. `light-dark()` takes two colors of any of these kinds except styles and gradients: the first in light mode and the second in dark mode.

Gradient colors can be plain colors, spaced evenly, or `{ color, location }` stops. `tint` and the colors of nested `txt` spans take colors only.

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

`stroke` draws the outline centered on the shape's edge, so half of its width falls outside the frame. `strokeborder` draws the outline inside the edge, like SwiftUI's `strokeBorder`, which keeps it within the frame. Use `strokeborder` for panel borders and rings that must sit on exact pixels. `strokeborder` takes precedence when both are set.

| Element                                  | SwiftUI                        | Attributes                                                                    |
| ---------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------- |
| `rectangle`                              | `Rectangle`                    |                                                                               |
| `roundedrectangle`                       | `RoundedRectangle`             | `cornerradius`, `cornerstyle`                                                 |
| `unevenroundedrectangle`                 | `UnevenRoundedRectangle`       | `topleading`, `toptrailing`, `bottomleading`, `bottomtrailing`, `cornerstyle` |
| `circleshape`, `ellipseshape`, `capsule` | `Circle`, `Ellipse`, `Capsule` | `cornerstyle` (on `capsule`)                                                  |
| `pathshape`                              | A `Path` from SVG path data    | `d`, `viewBox`                                                                |

All of them also take `linewidth`, `linecap`, `linejoin`, `dash`, `dashphase`, and `fillrule` (`nonzero` or `evenodd`). `cornerstyle` is `continuous`, the default, or `circular`. A `pathshape` reads every SVG path command, including arcs. With a `viewBox`, it scales the path to fit its frame the way an SVG icon does; without one, it draws the path at its own coordinates.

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

The children take the SVG attributes that the [element reference](reference.md#html-and-svg) lists. The `canvasview` itself takes the modifiers instead of SVG presentation attributes, so wrap children in a `g` to give them the same `fill` or `stroke`. VoiceOver reads the text of a `title` child, or the `a11ylabel`.

`brightness`, `colormultiply`, `blendmode`, and `compositinggroup` change how an element's colors mix with what's behind it. `brightness` is a number from -1 to 1 that lightens or darkens the element. `colormultiply` multiplies the element's colors by a color, which tints it. `blendmode` takes one of the CSS blend mode names, such as `multiply`, `sn-screen`, or `color-dodge`. Set `compositinggroup` to blend an element's children as one layer, so the blend mode and `opacity` apply to the group rather than to each child.

`grayscale`, `saturation`, `contrast`, `huerotation`, `colorinvert`, and `luminancetoalpha` filter an element's colors, like the SwiftUI modifiers of the same names. `grayscale` takes a value from 0 to 1, or no value for fully gray. `saturation` and `contrast` take a factor where 1 leaves the colors unchanged and 0 removes all color or all contrast. `huerotation` turns every color around the color wheel by a number of degrees. `colorinvert` inverts every color, and `luminancetoalpha` turns the element into a black mask whose opacity follows each color's brightness.

`drawinggroup` draws an element's content into one offscreen image with Metal before it reaches the screen, like SwiftUI's `drawingGroup`. That speeds up complex drawing, such as a chart made of hundreds of shapes, but anything the content draws outside the element's frame, such as an offset child, is cut off. The element's own background, shadows, and transforms are drawn outside the image, so they still show. `geometrygroup` makes an element animate its position and size as one unit, like SwiftUI's `geometryGroup`, so its children are laid out inside its current frame as it animates. Without it, a child that appears while the element grows jumps straight to where it ends up. With it, the child moves along with the element.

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
<imageview
  name="Logo"
  shader={{
    function: "duotone",
    arguments: [{ color: "indigo" }, { color: "mint" }],
  }}
/>
```

`type` is `color` unless you set `distortion` or `layer`. `arguments` come after the ones SwiftUI passes: numbers, arrays of 2 to 4 numbers, `{ color }`, `{ floats }`, `"bounds"`, and `"time"`, the seconds since the element appeared. With `"time"`, SwiftUI redraws the element on every frame, so the shader animates without any JavaScript running. A `distortion` or `layer` shader that moves pixels needs `maxSampleOffset`, the farthest distance in points that it reads from. The app reports a function or library that it can't find, along with the functions that the library has. Building `.metal` files needs Xcode's Metal toolchain, which you install with `xcodebuild -downloadComponent MetalToolchain`.

## How attributes are named

The names follow a few rules, so you can often guess one you haven't looked up:

- Attribute names are lowercase with no separators, like HTML's: `cornerradius`, `scrolldismisseskeyboard`. Names that come from SVG keep SVG's spelling, such as `viewBox`.
- Keys inside an object are camelCase when they have more than one word: `{ startRadius, endRadius }`, the `topLeading` corner of a `clipshape`, and `contentWidth` in the `onscroll` payload. One-word keys are lowercase, as in `{ color, width }`.
- A state attribute that the user can change reports the change with an event named after it: `presented` with `onpresentedchange`, `expanded` with `onexpandedchange`, and `selection` with `onselectionchange`. `bind:` uses the same pair. Form controls follow the web instead: `value` with `oninput` or `onchange`, `checked` with `onchange`, and `focused` with `onfocus` and `onblur`.
- `axis` takes one direction, `horizontal` or `vertical`, and `axes` takes `horizontal`, `vertical`, or `both`. A CSS stack lays out its children in its `direction`.
- Each idea has one name on every element that has it: `name` for an image from the asset catalog, `fit` for how an image scales into its frame, and `tracking` for the space between letters.

## Binding values

`bind:` keeps your state in sync with an attribute that the user can change, such as the text in a field or whether a sheet is showing:

```svelte
<script lang="ts">
  let name = $state("");
  let volume = $state(0.5);
  let notify = $state(true);
  let editing = $state(false);
</script>

<textfield placeholder="Name" bind:value={name}></textfield>
<slider bind:value={volume}><txt>Volume</txt></slider>
<toggle bind:checked={notify}><txt>Notifications</txt></toggle>
<button onclick={() => (editing = true)}>Edit</button>
<sheet bind:presented={editing}><txt>Editing {name}</txt></sheet>
```

| Element                                                                              | Binds                                   |
| ------------------------------------------------------------------------------------ | --------------------------------------- |
| `textfield`, `textarea`                                                              | `value`, `selection`                    |
| `securefield`                                                                        | `value`                                 |
| `toggle`                                                                             | `checked`                               |
| `picker`, `slider`, `stepper`, `datepicker`, `sn-date-picker`, `colorpicker`         | `value`                                 |
| `disclosuregroup`, `sn-section`                                                      | `expanded`                              |
| `sn-tabs`                                                                            | `selection`                             |
| `scrollview`                                                                         | `scrollid`                              |
| `sn-list`                                                                            | `selection`, `editing`, `scrollid`      |
| `sn-table`                                                                           | `selection`, `sort`                     |
| `sn-stack`                                                                           | `path`                                  |
| `sn-split`                                                                           | `visibility`, `compactcolumn`           |
| `sn-search`                                                                          | `value`, `presented`, `tokens`, `scope` |
| `sheet`, `fullscreencover`, `popover`, `sn-inspector`, `alert`, `confirmationdialog` | `presented`                             |
| `photospicker`, `fileimporter`, `fileexporter`                                       | `presented`                             |
| `ios:scene-accessory`                                                                | `enabled`                               |

Every element can also bind `focus`, the field inside it that has focus, and `a11yfocused`, whether VoiceOver focus is on it. Fields, and any element with `focusable`, can bind `focused`.

A binding on any other attribute fails the build, with a message that lists what the element can bind. The binding updates your state before the element's own handlers run, so an `oninput` next to `bind:value` already sees the new text. To change a value on its way in, use a function binding: `bind:value={() => name, (value) => (name = value.slice(0, 12))}` limits a field to 12 characters, and the field shows the shortened text. With `bind:presented`, a presentation, from `sheet` to `confirmationdialog`, is shown while the value is true, and the value becomes false when the user dismisses it.

`bind:` needs `svelteNativePreprocess()` in `svelte.config.js`, as in [Getting started](getting-started.md). It covers the elements that come with Svelte Native and the native components you register. On a native component, `bind:name` sets the `name` attribute and updates your state when the component sends a `namechange` event, as [Native modules and components](native-modules.md#native-components) describes.

## Element refs and focus

`bind:this` doesn't work on native elements, so Svelte Native gives you `ref()` instead. On the HTML and SVG tags that the host draws, such as `svg`, `g`, and `p`, `bind:this` works, so libraries that bind those tags compile. The variable holds the node while the tag is rendered and goes back to `null` after the tag is removed. A ref is an attachment: put it on an element with `{@attach}`, then call its methods to move focus, scroll, or measure:

```svelte
<script lang="ts">
  import { ref } from "@sveltenative/swiftui";

  const field = ref();
  const rows = ref();
</script>

<sn-list {@attach rows}>
  <textfield {@attach field} onsubmit={() => field.focus()} />
  <!-- rows -->
</sn-list>
<button onclick={() => rows.scrollTo("bottom")}>Jump to the end</button>
```

| Method                                 | What it does                                                                                                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `focus()`, `blur()`                    | Moves keyboard focus to the element, or takes it away                                                                                                                                                                                                                          |
| `scrollIntoView({ anchor, animated })` | Scrolls the nearest `scrollview` or `sn-list` until the element is visible. `anchor` is `top`, `center`, `bottom`, `leading`, `trailing`, or a corner such as `topLeading`. Scrolling is animated unless `animated` is `false`                                                 |
| `scrollTo(edge, { animated })`         | On a `scrollview` or `sn-list`, scrolls to its first child (`"top"`) or last child (`"bottom"`)                                                                                                                                                                                |
| `scrollTo({ x, y }, { animated })`     | On a `scrollview` or `sn-list`, scrolls to an offset in points from its top leading corner. Pass `x`, `y`, or both, and leave out the axis you don't need.                                                                                                                     |
| `measure()`                            | Resolves to the element's `{ x, y, width, height }` in window coordinates, in points, once the element is on screen. An element with no width or height, like an empty stack, resolves 100 ms after its last size change. It resolves to `null` if the element goes away first |

Calls made before the element reaches SwiftUI wait for it, so you can call `focus()` right after rendering a field. When the element is gone, calls do nothing.

`scrolldisabled` stops a `scrollview` or `sn-list` from scrolling and keeps its content in place. `onscrollphase` reports what the scroll is doing, and `onscrollvisibility` reports when an element enters or leaves the visible part of its scroll view, so you can load more rows as they come into view. Set `visibilitythreshold` to require a larger part of the element to be on screen before it counts as visible.

Each row needs a `tag` for `bind:scrollid` to hold the tag of the row at the top of a `scrollview` or `sn-list` in your state. In a `scrollview`, the rows are the children of the stack inside it, and in an `sn-list` they're its rows. Setting `scrollid` to a row's `tag` scrolls that row to the top. When the user scrolls, `scrollid` changes to the `tag` of the row that ends up at the top, and `onscrollidchange` runs. Until the user scrolls, `scrollid` keeps the value you set, or `null`:

```svelte
<script lang="ts">
  let top: string | number | null = $state(null);
</script>

<button onclick={() => (top = 30)}>Jump to row 30</button>
<scrollview bind:scrollid={top}>
  <lazyvstack>
    {#each rows as row (row.id)}
      <txt tag={row.id}>{row.title}</txt>
    {/each}
  </lazyvstack>
</scrollview>
```

For declarative focus, `textfield`, `securefield`, and `textarea` take a `focused` attribute and fire `onfocus` and `onblur`. Other elements do the same once they have `focusable`. They can then take focus from a hardware keyboard. `bind:focused` keeps your state and the focus in sync in both directions:

```svelte
<script lang="ts">
  let name = $state("");
  let editing = $state(false);
</script>

<textfield bind:value={name} bind:focused={editing}></textfield>
{#if editing}
  <button onclick={() => (editing = false)}>Done editing</button>
{/if}
```

To track focus across several fields, give each field a `focusid` and bind `focus` on an element around them, like SwiftUI's `focused(_:equals:)`. `focus` holds the `focusid` of the field that has focus, or `null` when none does. Set it to move focus, such as to the next field when the user presses Return, or set it to `null` to dismiss the keyboard. `onfocuschange` runs with the new value whenever focus moves:

```svelte
<script lang="ts">
  let field: string | number | null = $state(null);
</script>

<formview bind:focus={field}>
  <textfield
    focusid="email"
    placeholder="Email"
    onsubmit={() => (field = "password")}
  />
  <securefield
    focusid="password"
    placeholder="Password"
    onsubmit={() => (field = null)}
  />
</formview>
```

Pressing Return in a text field ends editing, as usual in SwiftUI. To keep the keyboard up for the next entry, call `focus()` in `onsubmit`.

## Hardware keyboards

On an iPad with a keyboard attached, or an iPhone with one connected, people expect shortcuts and arrow keys to work. Give a `button` a `shortcut`, such as `cmd+s`, `cmd+shift+n`, or `escape`, and pressing the key triggers the button wherever focus is. `shortcut="default"` makes the button the one that Return presses, and `shortcut="cancel"` makes it the one that Escape presses. Holding Command on iPad lists the shortcuts of the buttons in menus and toolbars.

`onkeypress` runs when the user presses a key while the element, or an element inside it, has focus. It receives `{ key, characters, modifiers, phase }`, where `key` is a name such as `left`, `return`, or `escape`, or the character on the key. `keys` lists the keys the element handles. The element handles those keys, and every other key passes on to the elements around it. Without `keys`, the handler sees every key and still passes each one on. A field has focus while the user types in it. Any other element needs `focusable`, and `focused` or `ref().focus()` to give it focus:

```svelte
<script lang="ts">
  let position = $state(0);
  let active = $state(false);
</script>

<hstack
  focusable
  bind:focused={active}
  keys={["left", "right"]}
  onkeypress={(press) => (position += press.key === "right" ? 1 : -1)}
>
  <txt>Position {position}</txt>
</hstack>
<button onclick={() => (active = true)}>Use the arrow keys</button>
```

`onsubmit` on a container runs when the user presses Return in any text field inside it, so a form can save once for all of its fields. `submitscope` keeps the Return key in the fields inside an element from reaching the `onsubmit` of the elements around it, such as a search field inside a form.

## Drag and drop

`draggable` lets the user touch and hold an element, then drag it onto another element. Its value is what the drop receives: a string, a number, or an object, as long as it can be encoded as JSON. `ondrop` on the element underneath is called with `{ items, location }`. `items` holds the dropped values, and `location` is where they landed, in points from the element's top-left corner. Text and links that the user drags in from another app, such as Safari, arrive as strings, and a string value drops into other apps as text. `ondroptargetchange` is called with `true` when a drag moves over the element and with `false` when it leaves or drops, so the element can highlight itself:

```svelte
<script lang="ts">
  const tasks = ["Groceries", "Taxes"];
  let done: Array<string> = $state([]);
  let isTargeted = $state(false);
</script>

{#each tasks as task (task)}
  <txt padding background="yellow" radius={8} draggable={task}>{task}</txt>
{/each}
<vstack
  padding
  background={isTargeted ? "mint" : "secondarySystemBackground"}
  ondrop={(drop) => done.push(...drop.items.map(String))}
  ondroptargetchange={(targeted) => (isTargeted = targeted)}
>
  <txt>Done: {done.join(", ")}</txt>
</vstack>
```

An object value, such as `draggable={{ id: 7, title: task }}`, arrives in `items` as the same object. `draggable={false}` turns dragging off, so `draggable={editing && task}` lets the user drag tasks only while editing. iOS shows the element itself under the finger. To show something else, put a `dragpreview` inside the element, with the view you want to show as its children.

Dragged values travel as the `dev.sveltenative.value` type, which conforms to JSON. Apps made with `sveltenative create` declare it in their Info.plist. In an app you set up yourself, add a `UTExportedTypeDeclarations` entry with `UTTypeIdentifier` set to `dev.sveltenative.value` and `UTTypeConformsTo` set to `public.json`. `sveltenative doctor` warns when an app uses `draggable` without it.

## Transitions and animation

Svelte's `transition:`, `in:`, and `out:` directives work with `fade`, `fly`, `scale`, `slide`, and `blur` from `svelte/transition`, and `animate:flip` works in a keyed `{#each}` block. `svelteNativePreprocess()` turns them into the attributes below, as [Svelte features](svelte-features.md#what-swiftuipreprocess-translates) explains. The `transition`, `in`, and `out` attributes give you all of SwiftUI's transitions, and they work on any element:

```svelte
{#if saved}
  <txt transition={["scale", "opacity"]} animation="bouncy">Saved!</txt>
{/if}

{#if expanded}
  <vstack
    in={{ move: "top" }}
    out="opacity"
    animation={{ type: "easeOut", duration: 250 }}
  >
    <txt>Details</txt>
  </vstack>
{/if}
```

- `transition` plays when the element is added and when it's removed. `in` plays only when it's added, and `out` only when it's removed, the way Svelte's directives do.
- A transition is one part, or an array of parts that play together, as in `["scale", "opacity"]`. The parts are `opacity`, `scale`, `slide`, `blur`, `move`, and `push`. To pick the edge that `move` or `push` uses, write `{ move: "top" }` or `{ push: "leading" }`, with an edge of `top`, `bottom`, `leading`, or `trailing`. Without an edge, `move` comes from the bottom and `push` from the trailing edge. `scale` grows the element from nothing, and `{ scale: 0.95 }` grows it from 95% of its size instead. Svelte's `scale` with a `start` option becomes the same part. In debug builds, a part Svelte Native doesn't know prints a warning.
- `animation` sets the curve: `default`, `linear`, `easeIn`, `easeOut`, `easeInOut`, `spring`, `snappy`, `bouncy`, or `interactiveSpring`. `interactiveSpring` is a short spring meant for animations that follow a gesture, such as a drag. For more control, pass an object. Its `type` is the curve, `duration` and `delay` are in milliseconds, and `bounce` goes from -1 to 1 for the spring curves. It also takes `speed`, `repeat` (a count, or `true` to repeat forever), and `autoreverses`.
- To describe a spring by its physics instead of its duration and bounce, give `stiffness` and `damping`, and optionally `mass`, which defaults to 1. These use SwiftUI's units, so `{ stiffness: 170, damping: 15 }` is a lively spring and a higher `damping` settles it sooner. Without a `type`, these options make a `spring`. They replace `duration` and `bounce` on any spring curve, and other curves ignore them. Svelte's `spring` from `svelte/motion` takes `stiffness` and `damping` from 0 to 1, so its values don't carry over.
- `animation` also sets the curve that `animated` uses when a container's children change.
- `onintroend` runs when an element's `transition` or `in` finishes playing, and `onoutroend` runs when its `transition` or `out` finishes. Use `onoutroend` to wait until an element has left the screen, for example to call a callback that removes a toast. When the transition doesn't animate, such as with `animation={false}`, the handler runs right away. `onoutroend` runs even though the element is already gone. Only the element that was removed gets it, not the elements inside it, and an element without a transition never gets either event.

To set your own easing, use `type: "timingCurve"` with `curve`, which takes the four control points of a cubic Bézier, as in CSS. `curve: [0.4, 0, 0.2, 1]` is the standard ease-in-out curve. The same object works for `animation`, `in`, `out`, and `withAnimation`. Set `disablesanimations` on an element to stop its changes from animating, including changes that a surrounding `withAnimation` makes.

A button can show feedback while it's pressed or while the pointer is over it. Set `pressed` or `hovered` on the `button` to an object with any modifier, such as `background`, `radius`, `border`, `shadow`, `colormultiply`, `scale`, `opacity`, `brightness`, or `color`. Each value replaces the same attribute on the button's direct children while that state is active, and a value of `false` removes it, for example, `shadow: false` removes a child's shadow. Any element inside the button can also set its own `pressed` or `hovered`, which applies to that element alone while the button is in that state. For example, `<txt pressed={{ color: "red" }}>` changes the text's color while the button is pressed, and a `<background>` child can drop its shadow with `pressed={{ shadow: false }}`. An element's own values win over the button's. The state's `animation` plays when the state starts, and again when it ends unless the state that follows sets its own, so a press fades in and out on the same curve. Without `animation`, the change uses SwiftUI's default animation. The press state comes from the button style, so it does not wait for a message to go to Svelte and back. A button with feedback anywhere in its label uses this press styling in place of its `variant`, so draw its chrome with the label's own modifiers.

Elements other than buttons have the same states. An element with an `ontap`, `onlongpress`, or `ondrag` handler tracks presses and the pointer itself, so `pressed` and `hovered` work on it and on anything inside it, and its handlers still run. For example, `<vstack ontap={open} pressed={{ scale: 0.97 }}>` shrinks a card while it's held. `hovered` works on any other element too, and follows the pointer over that element. `pressed` needs something that tracks presses, so on an element without one it never applies, and debug builds print a warning.

On iPad with a pointer and on Apple Vision Pro, `hovereffect` sets the system effect that plays while the pointer or the user's gaze is over an element. `highlight` turns the pointer into a highlighted shape behind the element, `lift` slides the pointer under the element and raises it with a shadow, and `automatic` lets the system pick one for the element. `hovereffect={false}` turns off the effect that buttons and other controls show by default. Unlike `hovered`, the effect is drawn by the system, and on a Mac `hovereffect` does nothing.

Two more modifiers cover effects that button feedback often needs. A `boxshadow` layer with `inset: true` gives a pressed-in look, such as `pressed={{ boxshadow: { inset: true, y: 2, blur: 6, color: "light-dark(#00000026, #00000080)" } }}`, where `light-dark()` gives the shadow a stronger color in dark mode. `lighten` brightens an element by multiplying its colors by one plus the amount that you give, like CSS's `brightness()` filter. For example, `hovered={{ lighten: 0.125 }}` lightens a row when the pointer is over it.

Shared-element transitions take two steps. Put `namespace` on a container, such as a `vstack`, and give the elements that trade places inside it the same `matchedid`. When one replaces the other in a state change wrapped in `withAnimation`, the element animates from its old frame to its new one. Use this to move a thumbnail into a detail view or a badge into a larger one.

A pushed `sn-screen`, a `sheet`, or a `fullscreencover` can zoom out of the element that opened it, the way Photos opens a photo. Mark the source with `matchedtransitionsource` and an ID, and set `navigationtransition={{ zoom: id }}` on the screen with the same ID. When the screen goes away, it zooms back into the source, and the swipe back follows the user's finger. The zoom rounds its corners to the source's `radius`. You don't need a `namespace`, and each source on screen needs its own ID. On iOS 18 and later only; other platforms use the standard transition.

```svelte
<sn-stack onpop={() => (selected = null)}>
  <sn-screen title="Trips">
    {#each trips as trip (trip.id)}
      <button onclick={() => (selected = trip)}>
        <imageview
          name={trip.photo}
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

`contenttransition` animates a change to the text or symbol inside an element instead of the element itself. `contenttransition="numeric"` on a `txt` rolls each digit of a counter, and when the text is a number, the digits roll up as it grows and down as it shrinks. `contenttransition="symbol"` on an `sn-icon` swaps one symbol for another with the replace effect when its `name` changes. `interpolate` blends the glyphs of the old and new text, and `opacity` crossfades them. A `txt` or `sn-icon` with `contenttransition` animates its own changes using its `animation` curve, so `<txt contenttransition="numeric">{count}</txt>` animates each time `count` changes, without needing `withAnimation`. On a stack or a `button`, it sets the transition for the text and symbols inside, which animate when you wrap the change in `withAnimation`.

### Phases and keyframes

`phases` and `keyframes` play an animation that Swift runs on its own, so no JavaScript runs on each frame. `phases` steps through a list of effect values, like SwiftUI's `phaseAnimator`. Each step sets `opacity`, `scale`, `blur`, `rotation`, `x`, `y`, or `brightness`, and its `animation` sets the curve that leads into it. An array loops while the element is on screen. `{ steps, trigger }` runs through the steps once each time `trigger` changes, so this button bounces on every tap:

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

`keyframes` gives each effect its own track, like SwiftUI's `keyframeAnimator`. A track is an array of `{ value, duration, curve }` keyframes, with the duration in milliseconds. `curve` is `cubic` by default, `linear`, `spring`, or `move`, which jumps to the value. The tracks play at the same time, once for each change of `trigger`, or in a loop without one. For example, `keyframes={{ x: [{ value: -8, duration: 60 }, { value: 8, duration: 120 }, { value: 0, duration: 60 }], trigger: errors }}` shakes a field when `errors` changes. The effects apply on top of the element's own modifiers, and the first step of `phases` should match how the element looks at rest.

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

- `withAnimation` runs the callback, flushes the updates it causes right away, and sends them to SwiftUI inside an animation. Changed attributes, text, and added or removed elements all animate together. Updates that were already waiting go out first, without animation.
- The second argument takes the same values as the `animation` attribute. Leave it out for SwiftUI's default animation, or pass `false` to turn animations off for that change.
- The third argument is a callback that runs once the animation has finished, like the completion handler of SwiftUI's `withAnimation`. When the change doesn't update the screen, it runs right after the call returns.
- It returns whatever the callback returns. Only changes made synchronously in the callback animate, so for async work, call `withAnimation` again once the data arrives.
- A `withAnimation` that runs while another one is applying its changes, for example from an `$effect` that the outer change triggers, waits until those changes have gone out. Its callback then runs with its own animation, the way an `onChange` animation in SwiftUI applies on top of the change that triggered it. The inner call returns `undefined`.
- Call it from event handlers, timers, and other callbacks, not from inside `$derived`.

## Header, footer, label, background, and overlay

Where SwiftUI takes a view builder, Svelte Native takes a child element with the builder's name. Its children become the view, so a header can hold a symbol, a badge can sit over an image, and a snippet can fill any of them:

```svelte
<script lang="ts">
  const avatar = "https://github.com/sveltejs.png";
</script>

{#snippet heading(text: string)}
  <hstack spacing={6}><sn-icon name="sf:iphone" /><txt>{text}</txt></hstack>
{/snippet}

<sn-section>
  <header>{@render heading("This device")}</header>
  <!-- rows -->
  <footer><txt>Updated just now</txt></footer>
</sn-section>

<asyncimage src={avatar} width={48} height={48}>
  <overlay alignment="bottomTrailing">
    <sn-icon name="sf:checkmark.seal.fill" label="Verified" />
  </overlay>
</asyncimage>
```

| Element                 | Goes inside  | SwiftUI                                                                                                                                                  |
| ----------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `header`, `footer`      | `sn-section` | `Section`'s `header` and `footer`                                                                                                                        |
| `label`                 | `picker`     | `Picker`'s `label`                                                                                                                                       |
| `background`, `overlay` | Any element  | `.background(alignment:)` and `.overlay(alignment:)`. `alignment` is `center` (the default), an edge such as `top`, or a corner such as `bottomTrailing` |

The slot elements aren't laid out with the other children. A `header` or `footer` element replaces the attribute of the same name, and `background` and `overlay` draw behind or in front of the element at its size.

A `label` element has no attributes of its own. Its children become the label, and a development build warns about any attribute you put on the `label` itself, so put modifiers on the elements inside it.

## Presentations, toolbars, and swipe actions

These elements aren't drawn where they appear. Instead, they attach to the element around them, the way their SwiftUI modifiers do:

- A `sheet`, `fullscreencover`, `alert`, or `sn-inspector` is presented for as long as it's rendered, so you show and hide it with `{#if}` or with `bind:presented`. It can go anywhere in your markup, even inside a list row or a component: Svelte Native presents it from the nearest `sn-screen`, `sn-tab`, or presentation around it, or from the root of the app. When the user dismisses it, `onpresentedchange` runs with `false` so you can update your state. An `alert` uses its `txt` children as the message, its `textfield` and `securefield` children as fields the user types in, and its `button` children as the actions. `bind:value` works on those fields as it does anywhere else, so an alert can ask for a name or a password. [Presentation rules](#presentation-rules) covers where each kind opens from and what happens when two are rendered at once.
- A `popover` or a `confirmationdialog` points at the element it's in, so put it inside the `button` that opens it. Both support `bind:presented`. A `confirmationdialog` works like an `alert`, and `titlevisibility="visible"` shows its `title`. On iPhone, a popover opens as a sheet unless you set `adaptation="popover"`. A popover is as wide as its content, so give long text a `width`.
- Sheets, popovers, and inspectors take `detents`, the heights the user can drag them to: `medium`, `large`, `{ fraction }` for a fraction of the screen, such as `{ fraction: 0.25 }`, or `{ points }` for a height in points, such as `{ points: 300 }`. `dragindicator="visible"` shows the handle, `dismissible={false}` keeps the user from swiping it away, `backgroundinteraction` lets the user keep using the screen behind it (`true`, or a detent such as `{ fraction: 0.25 }` to allow it only up to that height), and `cornerradius` rounds its corners. A `fullscreencover` covers the whole screen and never closes with a swipe.
- A `sheet` also takes `sizing`, its size on iPad and Mac: `page`, `form` for a smaller size that fits a form, or `fitted` for the size of its content. Sheets, popovers, and inspectors take `contentinteraction`: with `scrolls`, a swipe on scrolling content scrolls it, and with `resizes`, the same swipe first moves the sheet between its detents.
- A `dismissalconfirmation` inside a `sheet` or `popover` shows the user a prompt before they can swipe the sheet away or tap outside it. It stays active as long as it's rendered, so wrap it in an `{#if}` that checks for unsaved changes. Like an `alert`, it uses its `button` children as the actions and its `txt` children as the message. A button with `role="cancel"` keeps the sheet open, and so does tapping outside the dialog on iOS 26 and later. Any other button runs its `onclick` and then closes the sheet, which runs `onpresentedchange`. It works on every iOS version Svelte Native supports. Your own buttons, such as a Cancel button in the toolbar, still close the sheet without asking, so ask there yourself if you need to.

```svelte
<script lang="ts">
  let { onclose }: { onclose: () => void } = $props();
  let draft = $state("");
</script>

<sheet onpresentedchange={onclose}>
  <formview>
    <textfield placeholder="Note" bind:value={draft} />
  </formview>
  {#if draft !== ""}
    <dismissalconfirmation title="Discard this note?">
      <txt>The note hasn't been saved.</txt>
      <button role="destructive">Discard</button>
      <button role="cancel">Keep editing</button>
    </dismissalconfirmation>
  {/if}
</sheet>
```

- An `sn-inspector` opens as a column beside the content on iPad and as a sheet on iPhone; put it inside an `sn-screen` and set `columnwidth` to a width or to `{ min, ideal, max }`.
- An `sn-screen` takes options for its bars, where `subtitle` shows a line under the title on iOS 26, `titledisplaymode` is `automatic`, `inline`, or `large`, and `backbuttonhidden` hides the back button. `navbarvisibility` and `tabbarvisibility` take `visible`, `hidden`, or `automatic`, and `navbarbackground` fills the navigation bar with a color or a material. `containerbackground` fills the whole screen behind its content, including under the bars, with a color, a gradient such as `mint.gradient`, or a material, and you can set it on an `sn-stack` to give every screen in the stack the same background. An `sn-list` or `formview` draws its own background on top, which is why you set `scrollcontentbackground="hidden"` on it to let the container background show through.
- An `sn-toolbar` inside an `sn-screen` adds its children as toolbar items, and its `placement` picks where they go: `trailing` (the default), `leading`, `principal` (in place of the title), `bottom`, `keyboard`, or the semantic placements `primaryAction`, `secondaryAction` (in the More menu), `confirmationAction`, `cancellationAction`, `destructiveAction`, `navigation`, and `status`. An `sn-toolbar` also works inside any other element, such as a dialog or a section of a page, and attaches to that element. For example, an `sn-toolbar` with `placement="keyboard"` next to a `textfield` in a `vstack` shows its bar above the keyboard while the field has focus. An `sn-menu` in a toolbar opens as a menu, and on iOS 26 an `sn-toolbar-spacer` between two toolbars with the same `placement` separates their items, with a fixed gap or with `variant="flexible"` to push them apart. On iOS 26 the floating tab bar covers the bottom bar, so set `tabbarvisibility="hidden"` on a screen that has a bottom toolbar.
- `toolbarrole` on an `sn-screen`, or on any element inside one, sets the role of its toolbar. `editor` suits a document editor and, on iPad, moves the title to the leading edge to make room for `secondaryAction` items in the center. `browser` also moves the title to the leading edge on iPad, while `navigationStack` and `automatic` keep the standard layout. When a narrow screen can't fit every item, `visibilitypriority` on an `sn-toolbar` controls which of its items stay in the bar, with `high` items staying longest and `low` items moving into the More menu first (requires iOS 27 or later).
- Set `customizationid` on an `sn-toolbar` to let the user rearrange and remove its items on iPad, and give each item an `id` so that the user's choices stay with it when you change the toolbar. Toolbars that share a `customizationid` form one customizable toolbar whose choices SwiftUI saves under the `customizationid`. An element can have only one customizable toolbar, so if its toolbars use different IDs, only the first ID becomes customizable, and toolbars with any other ID behave like ordinary toolbars.
- An `sn-swipe-actions` inside a list row adds its buttons as the row's swipe actions.
- An `ios:scene-accessory` inside any element gives the system content that it can show outside the app's window. With `variant="external"` (the default), the system can show its children on an external display or over AirPlay without letting the user interact with them, and with `variant="camera"` on iOS 27.1 and later, it can show them while the app captures from the camera, such as a teleprompter the person on camera reads. The system decides when the accessory appears, so the app must work without it. `onavailabilitychange` runs with `true` when the system can show it and `false` when it no longer can, and `enabled` (or `bind:enabled`) turns it off; it needs iOS 27 or later and does nothing on other platforms.
- A `contextmenu` inside any element opens its children as a menu when the user touches and holds the element (or right-clicks it on the Mac), and it takes the same items as an `sn-menu`: buttons, toggles, pickers, dividers, sections, and nested menus. Add a `preview` child to show a custom view above the menu in place of the element itself.

```svelte
<script lang="ts">
  let items: Array<string> = $state(["Milk", "Eggs"]);
  let confirming = $state(false);
</script>

<sn-stack>
  <sn-screen title="Groceries">
    <sn-list>
      {#each items as item (item)}
        <txt>{item}</txt>
      {/each}
    </sn-list>

    <sn-toolbar>
      <button onclick={() => (confirming = true)}>Clear</button>
    </sn-toolbar>

    {#if confirming}
      <alert
        title="Clear the list?"
        onpresentedchange={() => (confirming = false)}
      >
        <txt>This can't be undone.</txt>
        <button role="cancel" onclick={() => (confirming = false)}
          >Cancel</button
        >
        <button role="destructive" onclick={() => (items = [])}>Clear</button>
      </alert>
    {/if}
  </sn-screen>
</sn-stack>
```

A sheet or full-screen cover can set its background with `presentationbackground`. It takes a color, material, or gradient. It also takes `clear` for no background, or `{ glass: "regular" }` for a Liquid Glass background. The glass variant `clear` is also available. Before iOS 26, the glass background falls back to a material. A sheet's detents can be a height in points, such as `detents={[320]}`, so a drawer can fit its content.

### Presentation rules

- A `sheet`, `fullscreencover`, `alert`, or `sn-inspector` opens from its host: the nearest `sn-screen`, `sn-tab`, `sheet`, `fullscreencover`, `popover`, or `sn-inspector` around it, or the root of the app. A `popover`, `confirmationdialog`, `fileimporter`, `fileexporter`, or `photospicker` opens from the element it's directly inside.
- A host shows one presentation of each kind. If two sheets are rendered under one host, the one rendered first shows, and the second waits until the first closes. Debug builds print a warning about it. An element uses only its first `popover`, its first `confirmationdialog`, and its first picker of each kind.
- In a compact width, such as on iPhone, an `sn-inspector` opens as a sheet, so it takes turns with a `sheet` under the same host.
- A host opens nothing until it's on screen, so a sheet in a screen's first render opens once the screen has appeared.
- A sheet inside another sheet opens on top of it, because the first sheet is its host.
- When the user dismisses a presentation, `onpresentedchange` runs with `false`. With `bind:presented`, your state updates on its own.

### Dialogs you draw yourself

A `sheet` or an `alert` looks the way iOS draws it. For a dialog with your own design, such as a card in the middle of the screen, call `present()` from `@sveltenative/swiftui/present` with a snippet. Render one `Presenter` at the root of the app, above everything else, and it draws each presented snippet over a dimmed backdrop:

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
  <txt font="headline">Discard this draft?</txt>
  <button onclick={presentation.close}>Keep editing</button>
</vstack>
```

- `present()` returns the same object, with `close()`, `isOpen`, and `dismissible`. A dialog closes when the user taps the backdrop or uses the VoiceOver escape gesture. Pass `dismissible: false` to keep it open until your code closes it, or set `presentation.dismissible` while it's open, for example while a form is saving.
- `onclose` runs after the dialog has finished animating away, so it's safe to start the next step there, such as navigating to another screen.
- A dialog can present another one, which shows on top of it. Closing a dialog also closes every dialog above it.
- `presentations.isPresenting` is true while any dialog is open, and `presentations.stack` lists them from the bottom up.
- `Presenter` takes `scrim`, the backdrop's color or material, `transition` and `animation` for how dialogs come and go, and `label`, what VoiceOver reads for the backdrop, which is "Close" by default. By default, a dialog grows from 95% of its size and fades in over 200 milliseconds.
- `Presenter` draws over the content around it, but under native sheets and covers. To show a dialog over a sheet, use an `alert` inside the sheet, or present the sheet's content with `present()` as well.

## Files and photos

`photospicker`, `fileimporter`, and `fileexporter` open the system pickers. Like a `confirmationdialog`, each one goes inside the `button` that opens it, shows while its `bind:presented` value is true, and sets the value back to false when the picker closes.

- `photospicker` opens the photo library, and `onpick` runs with the chosen photos and videos as an `Array<File>`. `filter` limits what the user can choose to `images`, `videos`, `livePhotos`, `screenshots`, or another kind of asset, or to an array of them. `maxcount` sets how many the user can choose: 1 by default, or 0 for no limit. `encoding="compatible"` converts HEIC photos to JPEG. The picker runs outside your app, so your app doesn't need permission to read the photo library.
- `fileimporter` opens the Files browser. `accept` lists the kinds of files the user can open, the same way an HTML `accept` attribute does: MIME types such as `text/plain` or `image/*`, extensions such as `.csv`, or uniform type identifiers such as `public.json`. `multiple` lets the user pick more than one file. `onpick` runs with the files after they're copied into your app, so you can keep reading them after the picker closes. `onerror` runs once for each file that couldn't be opened, such as an iCloud file that couldn't download.
- `fileexporter` saves a `File` or a `Blob` to a folder the user picks. `filename` sets the name the dialog suggests, which defaults to the `File`'s name, and the file's `type` sets its kind. `onexport` runs with the name the user saved it under.

The files are regular `File` objects, so `text()`, `arrayBuffer()`, `stream()`, and `slice()` work, and you can add them to a `FormData` or send them as a `fetch` body. Their bytes stay on disk until you read them, so a long video doesn't fill memory. To show a photo, pass `URL.createObjectURL(file)` as the `src` of an `asyncimage` or an `img`, and call `URL.revokeObjectURL` once you no longer show it. To share a file, or a `File` or `Blob` you made, pass it to an `sn-share` as its `item`. The file keeps its name in the share sheet, in AirDrop, and in Save to Files.

```svelte
<script lang="ts">
  let picking = $state(false);
  let photo = $state<string | null>(null);

  function show([file]: Array<File>) {
    if (file == null) return;
    if (photo != null) URL.revokeObjectURL(photo);
    photo = URL.createObjectURL(file);
  }
</script>

<button onclick={() => (picking = true)}>
  Choose a photo
  <photospicker bind:presented={picking} filter="images" onpick={show} />
</button>
{#if photo != null}
  <asyncimage
    src={photo}
    downsample={240}
    width={240}
    height={240}
    fit="fill"
  />
{/if}
```

## Accessibility

Every element is a SwiftUI view, so VoiceOver, Voice Control, and Switch Control work without extra code. Controls read their own labels and values, and `sn-icon` and `imageview` take a `label`. These attributes adjust what assistive technologies hear and do on any element:

| Attribute                                          | SwiftUI                                                                                                                                                                             |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `a11ylabel`, `a11yvalue`, `a11yhint`               | `.accessibilityLabel`, `.accessibilityValue`, and `.accessibilityHint`                                                                                                              |
| `a11yinputlabels`                                  | `.accessibilityInputLabels`: the names that Voice Control accepts for the element                                                                                                   |
| `a11ytraits`, `a11yremovetraits`                   | `.accessibilityAddTraits` and `.accessibilityRemoveTraits`, with names such as `button`, `header`, `selected`, or `toggle`                                                          |
| `a11yheading`                                      | `.accessibilityHeading`, with a level from `1` to `6`, or `true` for a heading without a level                                                                                      |
| `a11ysortpriority`                                 | `.accessibilitySortPriority`. VoiceOver visits elements with higher priorities first                                                                                                |
| `a11ychildren`                                     | `.accessibilityElement(children:)`. `combine` merges the children into one element, `contain` groups them under the element, and `ignore` hides them behind the element's own label |
| `a11yhidden`                                       | `.accessibilityHidden`                                                                                                                                                              |
| `a11yactions`, `ona11yaction(name)`                | `.accessibilityActions`: custom actions that VoiceOver lists in its Actions rotor                                                                                                   |
| `ona11yadjust(direction)`                          | `.accessibilityAdjustableAction`, where `direction` is `"increment"` or `"decrement"`                                                                                               |
| `ona11yactivate`, `ona11yescape`, `ona11ymagictap` | `.accessibilityAction` for the default action, the escape gesture, and the magic tap                                                                                                |
| `a11yfocused`, `ona11yfocusedchange(focused)`      | `.accessibilityFocused`: whether VoiceOver focus is on the element. `bind:a11yfocused` keeps your state in sync in both directions                                                  |
| `testid`                                           | `.accessibilityIdentifier`, for UI tests                                                                                                                                            |

This star rating reads as one adjustable element, so VoiceOver users swipe up or down to change it:

```svelte
<hstack
  a11ychildren="ignore"
  a11ylabel="Rating"
  a11yvalue="{rating} of 5 stars"
  ona11yadjust={(direction) => (rating += direction === "increment" ? 1 : -1)}
>
  {#each [1, 2, 3, 4, 5] as star (star)}
    <sn-icon name={star <= rating ? "sf:star.fill" : "sf:star"} />
  {/each}
</hstack>
```

- `testid` on a container applies to every element inside it, as `accessibilityIdentifier` does in SwiftUI. To give the container its own identifier and keep the identifiers of its children, add `a11ychildren="contain"`.
- To move VoiceOver to an element, such as the first result after a search or an error message after a failed save, set `a11yfocused` to `true`, or bind it to your state with `bind:a11yfocused`. When VoiceOver moves on, `ona11yfocusedchange` runs with `false` and a bound value is set to `false`, so setting it to `true` again moves focus back. Without VoiceOver running, the value has no effect.
- An `a11yrepresentation` inside an element replaces how assistive technologies see the element with its own children. A custom control can borrow the accessibility of a standard one this way: put a `slider` with the same value and handler inside the `a11yrepresentation` of a row of star buttons, and VoiceOver reads and adjusts the row as one slider. The children are never drawn.
- Custom rotors let VoiceOver users jump between related elements, such as the warnings in a long log. Set `a11yrotors` on a container to the names of its rotors, as in `a11yrotors={["Warnings"]}`, and set `a11yrotor="Warnings"` on each element inside it that belongs to that rotor, or an array of names for an element that belongs to more than one. VoiceOver reads each entry's `a11ylabel`, or its text if it has none, in the order the entries appear.
- `a11ylinkedgroup` links elements that belong together but sit apart on screen, such as a column header and the cells under it. VoiceOver moves between elements with the same `a11ylinkedgroup` as if they were next to each other.
- `announce(message)` from `@sveltenative/swiftui/app` makes VoiceOver speak a message, such as "Saved" after a background save. Pass `{ priority: "high" }` so that other speech can't interrupt it, or `{ priority: "low" }` to wait until current speech ends.
- `env` reports whether VoiceOver or Switch Control is running and whether the user turned on the related display settings. See [Device environment](environment.md).

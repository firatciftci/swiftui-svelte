# Styling

There are three ways to style an element, and you can mix them:

- **Modifier attributes**, such as `padding`, `background`, and `radius`; the [element reference](reference.md) lists every one.
- **CSS**, written in a component's `<style>` block or in an element's `style` attribute.
- **[Tailwind CSS](tailwind.md) classes**, such as `p-4 bg-white`.

CSS and Tailwind both become modifier attributes, and nothing on the device parses a stylesheet; an attribute written on the element always wins.

## Style blocks

You write a `<style>` block as you would on the web; Svelte scopes it to the component, and the `svelteNative()` Vite plugin turns each rule into native attributes at build time:

```svelte
<vstack class="card">
  <p class="title">Today</p>
  <button class="action">Add</button>
</vstack>

<style>
  .card {
    padding: 12px 16px;
    background: #f4f4f5;
    border-radius: 12px;
  }

  .card p {
    color: #3f3f46;
  }

  .title {
    font-weight: bold;
  }

  .card > .action:hover {
    opacity: 0.8;
  }

  @media (prefers-color-scheme: dark) {
    .card {
      background: #27272a;
    }
  }
</style>
```

Selectors can use classes, element names such as `p`, or both together, such as `p.title`. They can also match by ancestor, with the descendant combinator (`.card p`) and the child combinator (`.list > .row`), and when an ancestor's classes change, the elements inside it update; `:global(...)` works the same way it does in Svelte.

These states and media queries apply:

- The `:hover`, `:active`, `:disabled`, and `:enabled` states work on the element that the rule styles, but `:focus`, `:focus-visible`, and `:focus-within` have no effect because SwiftUI draws the focus ring.
- `prefers-color-scheme`, `prefers-reduced-motion`, `orientation`, and `min-width` or `max-width`, which compare against the window width.

Rules follow the CSS cascade, where a more specific selector wins and, between equal ones, the later rule wins. Between them, a component's rules win over Tailwind classes, the `style` attribute wins over both, and an attribute on the element wins over everything.

The build warns about a selector it can't match natively and skips that rule. Those selectors are sibling combinators (`+` and `~`), attribute and id selectors, pseudo-elements such as `::before`, structural states such as `:first-child`, and states on an ancestor, such as `.card:hover p`. Packages in `node_modules` that ship their own `<style>` blocks get every rule that maps, without warnings.

## The style attribute

The `style` attribute takes CSS declarations:

```svelte
<script lang="ts">
  let progress = $state(0.4);
  let isDone = $state(false);
</script>

<vstack style="padding: 8px; background-color: #e0f2fe">
  <vstack
    style="width: {progress * 200}px; height: 4px; background-color: #0284c7"
    style:opacity={isDone ? 0.5 : 1}
  ></vstack>
</vstack>
```

A fixed string compiles at build time, as in a `<style>` block, and so does a string that you pass to a component, even when the component spreads it onto an element with `{...rest}`. A value that changes, such as `style="width: {w}px"`, `style={css}`, or a `style:` directive, is converted by the mapper while the app runs. The Vite plugin adds that mapper, about 15 KB gzipped, only to apps with a component that uses one. The build can't see a style that a package builds in its own script and spreads onto an element; development builds warn about it, and importing `@sveltenative/swiftui/style` in the app's entry file adds the mapper.

SVG elements inside an `svg` and `time` keep their own `style` attribute, as the [element reference](reference.md) shows.

## Properties

A declaration becomes the same attributes as the Tailwind utility that sets it, so `padding: 16px` matches `p-4` and `font-weight: 600` matches `font-semibold`. The [Tailwind CSS](tailwind.md) docs list which properties have a native equivalent, and CSS shorthands are expanded first:

- `padding` and `margin` with one to four values
- `border-radius` with one to four corners
- `background` with a single color
- `transform` with `translate`, `rotate`, and `scale` functions
- `text-decoration`, which sets its line
- `font-family`, which uses the first family that isn't generic, such as `Georgia` in `Georgia, serif`, needs the font to be in the app.

Colors can be hex values, `rgb()`, `hsl()`, `oklch()`, or any of the CSS named colors, with a `px` counting as one point. The build warns about a declaration without a native equivalent, such as `transition`, and the run-time mapper logs the same warning in development builds.

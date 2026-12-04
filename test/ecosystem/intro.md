# Svelte packages

This page lists every package on svelte.dev's [packages page](https://svelte.dev/packages) and whether it runs in a Svelte Native app. A script in the Svelte Native repository writes it: the script downloads the latest version of each package, compiles its components the way an app build does, and renders the packages that have a test. Svelte Native compiles every component in Svelte 5 runes mode, including the components in your dependencies, so a package written in Svelte 4 syntax doesn't run. CI runs it every week and opens an issue when a row changes. To use a package that isn't listed, import it in a small screen and build the app. Svelte reports what the custom renderer can't compile.

The **Status** column has one of these values:

- **Works**: it runs without changes.
- **Works with setup**: it runs after the setup that its note describes.
- **Partly works**: part of it runs, and the note says which part doesn't.
- **Build or server only**: it runs on your build machine or your backend, not in the app.
- **Doesn't run**: it's written in Svelte 4 syntax, or it needs the DOM, a canvas, or a browser, and the note says what to use instead.
- **Not checked yet**: nothing has run it in an app.

The **Components** column says how many of the package's `.svelte` files compile with Svelte Native: all, some, or none. It's empty when the package has no components. A component that compiles can still need the DOM when it runs. The **Render test** column says whether the package's render test passes.

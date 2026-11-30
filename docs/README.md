# swiftui-svelte documentation

- [Getting started](getting-started.md): create an app from the template, or add swiftui-svelte to an app you already have.
- [Element reference](reference.md): every element and modifier, with the type of each attribute and an example.
- [Elements](elements.md): how the elements behave, from rich text, colors, and shapes to bindable components, refs and focus, transitions, presentations, and accessibility.
- [Svelte features](svelte-features.md): which Svelte features work, how transitions and `animate:flip` become native animations, and what to use instead of the features that need the DOM.
- [Routing](routing.md): file-based routes, load functions, errors, redirects, and deep links.
- [Navigation](navigation.md): navigation stacks and search.
- [Forms](forms.md): settings screens and sign-up forms, with text fields, keyboards, focus, and validation.
- [Loading data](loading-data.md): requests with loading and error states, pull to refresh, paging, saved data, and WebSockets.
- [Device environment, lifecycle, and localization](environment.md): the device's settings, app lifecycle events, deep links, restoring state, and translations.
- [Libraries](libraries.md): TanStack Query, tRPC, oRPC, and Better Auth, and the setup each one needs in the app.
- [Web APIs](web-apis.md): `fetch`, `WebSocket`, `localStorage`, and the other browser APIs that the app provides.
- [Native modules and components](native-modules.md): calling Swift from JavaScript, the built-in modules, and SwiftUI views as new elements.
- [Charts](charts.md): bar, line, point, area, rule, and pie charts drawn by Swift Charts, with selection, from the `@swiftui-svelte/charts` add-on.
- [Host protocol](protocol.md): what a native host must implement to run a swiftui-svelte app, including the render opcodes, value encoding, host globals, events, environment fields, and versioning.
- [Embedding in a Swift app](embedding.md): props, actions, several components in one bundle, and views that share one runtime.
- [Tailwind CSS](tailwind.md): applying Tailwind utility classes to elements, the variants for dark mode and window width, and which utilities have a native equivalent.
- [Performance](performance.md): keeping the app fast, and how to measure it on a device.
- [Testing](testing.md): rendering components in Vitest, finding elements, and tapping them.
- [Debugging](debugging.md): live reload, logging, Safari's Web Inspector, errors, and common problems.
- [Releasing to the App Store](app-store.md): release builds, versions, privacy, and testing before you submit.
- [Migrating to 1.0](migrating-to-1.0.md): the attributes, events, values, and types that 1.0 renames or removes, and what to write instead.

The example app shows every element in its Catalog tab. [CONTRIBUTING.md](../CONTRIBUTING.md) explains how to run it.

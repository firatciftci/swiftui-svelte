# Svelte Native documentation

- [Getting started](getting-started.md): create an app from the template, or add Svelte Native to an app you already have.
- [Coming from SwiftUI](coming-from-swiftui.md): a screen written both ways, SwiftUI views, modifiers, and property wrappers with their Svelte Native equivalents, and what works differently, such as modifier order.
- [Coming from SvelteKit](coming-from-sveltekit.md): what carries over from SvelteKit, the native elements that replace HTML, styling with CSS and Tailwind, and apps without a server.
- [Coming from React Native and Expo](coming-from-react-native.md): components, hooks, Expo Router, and Expo modules with their Svelte Native equivalents, and layout without flexbox.
- [Element reference](reference.md): every element and modifier, with the type of each attribute and an example.
- [Elements](elements.md): how the elements behave, from rich text, colors, and shapes to bindable components, element handles and focus, transitions, presentations, and accessibility.
- [Icons](icons.md): the icon sets, how to name an icon, aliases, and how icons draw on each platform.
- [Svelte features](svelte-features.md): which Svelte features work, how transitions and `animate:flip` become native animations, and what to use instead of the features that need the DOM.
- [Svelte compatibility](svelte-compatibility.md): the few places where an app behaves differently from Svelte on the web because it draws native views, with what to write instead.
- [Svelte versions](svelte-versions.md): which Svelte releases Svelte Native supports, how upcoming ones are tested, and what happens when the custom renderer API changes.
- [Routing](routing.md): file-based routes, load functions, errors, redirects, and deep links.
- [Navigation](navigation.md): navigation stacks and search.
- [Layouts for every iPhone](layouts.md): layouts that adapt to the space the app has, on the folding iPhone Duo, in Split View, and on iPad, with asymmetric safe areas, vertical bars, two-part layouts, and the fold.
- [Forms](forms.md): settings screens and sign-up forms, with text fields, keyboards, focus, and validation.
- [Loading data](loading-data.md): `load` functions for routes and `invalidate`, requests with loading and error states, pull to refresh, paging, saved data, and WebSockets.
- [Device environment, lifecycle, and localization](environment.md): the device's settings, app lifecycle events, deep links, restoring state, and translations.
- [Libraries](libraries.md): TanStack Query, tRPC, oRPC, and Better Auth, and the setup each one needs in the app.
- [Svelte packages](ecosystem.md): every package on svelte.dev's packages page, and whether it runs in a Svelte Native app.
- [Web APIs](web-apis.md): `fetch`, `WebSocket`, `localStorage`, and the other browser APIs that the app provides.
- [Native modules and components](native-modules.md): calling Swift from JavaScript, the built-in modules, and SwiftUI views as new elements.
- [Charts](charts.md): bar, line, point, area, rule, and pie charts drawn by Swift Charts, with selection, from the `@sveltenative/swiftui-charts` add-on.
- [Maps](maps.md): MapKit maps with markers, satellite imagery, and the region a user moves to, from the `@sveltenative/swiftui-maps` add-on.
- [Notifications](notifications.md): permission, local and push notifications, and taps that open deep links, from the `@sveltenative/swiftui-notifications` add-on.
- [Host protocol](protocol.md): what a native host must implement to run a Svelte Native app, including the render opcodes, value encoding, host globals, events, environment fields, and versioning.
- [Embedding in a Swift app](embedding.md): props, actions, several components in one bundle, and views that share one runtime.
- [Styling](styling.md): `<style>` blocks, the `style` attribute, and how CSS selectors, media queries, and properties become native attributes.
- [Tailwind CSS](tailwind.md): applying Tailwind utility classes to elements, the variants for dark mode and window width, and which utilities have a native equivalent.
- [Native signals](signals.md): elements that follow a drag, a scroll, or the clock on the main thread, without a trip through JavaScript on every frame, and the warning when a signal has to reach JavaScript.
- [Performance](performance.md): keeping the app fast, and how to measure it on a device.
- [Testing](testing.md): rendering components in Vitest, finding elements, and tapping them.
- [Debugging](debugging.md): live reload, logging, Safari's Web Inspector, errors, and common problems.
- [AI coding tools](ai-tools.md): the MCP server and `sveltenative fix`, which check Svelte files the way the app compiles them.
- [Releasing to the App Store](app-store.md): release builds, versions, privacy, and testing before you submit.

The example app shows every element in its Catalog tab. [CONTRIBUTING.md](../CONTRIBUTING.md) explains how to run it.

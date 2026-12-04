<div align="center">

<a href="https://sveltenative.dev"><img src=".github/assets/logo.svg" width="96" height="118" alt="Svelte Native logo"></a>

<h1>Svelte Native</h1>

<p><strong>Native development for the rest of us</strong></p>

</div>

Svelte Native builds native apps from Svelte components, which render as each platform's own views. The project is pre-release, and since the API changes often, there are no user guides yet; the user documentation will return at 1.0.

## Development

You need a Mac with Xcode 26 or later, [Homebrew](https://brew.sh), Node.js 24, and the pnpm version that `packageManager` in `package.json` pins.

```sh
git clone https://github.com/sveltenative/sveltenative.git
cd sveltenative
brew bundle
xcodebuild -downloadComponent MetalToolchain
pnpm install
```

The following commands build the npm package, type-check it, and run the JavaScript and Swift tests:

```sh
pnpm package
pnpm check
pnpm test
pnpm test:swift
```

To run the example app, start the dev server, generate the Xcode project, and run the SvelteHost scheme on a simulator:

```sh
pnpm dev
pnpm ios:project
open example/ios/SvelteHost.xcodeproj
```

[CONTRIBUTING.md](CONTRIBUTING.md) lists the other scripts and explains how to send a change. [SECURITY.md](SECURITY.md) explains how to report a vulnerability.

## License

[MIT](LICENSE)

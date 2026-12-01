import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DeviceList } from "@sveltenative/swiftui/ios";
import { doctor } from "@sveltenative/swiftui/doctor";
import { protocol, version } from "@sveltenative/swiftui/protocol";

const devices: DeviceList = {
  devices: {
    "com.apple.CoreSimulator.SimRuntime.iOS-27-2": [
      {
        udid: "PRO",
        name: "iPhone 18 Pro",
        state: "Shutdown",
        isAvailable: true,
      },
    ],
  },
};

const pbxproj = `
		10 /* JavaScript in Resources */ = {isa = PBXBuildFile; fileRef = 11 /* JavaScript */; };
		11 /* JavaScript */ = {isa = PBXFileReference; lastKnownFileType = folder; name = JavaScript; path = HelloApp/JavaScript; sourceTree = SOURCE_ROOT; };
		22 /* SvelteNative */ = {isa = XCRemoteSwiftPackageReference; repositoryURL = "https://github.com/sveltenative/sveltenative"; };
`;

function resolved(pin: Record<string, string>): string {
  return JSON.stringify({
    pins: [
      {
        identity: "swift-collections",
        location: "https://github.com/apple/swift-collections",
        state: { version: "1.0.0" },
      },
      {
        identity: "sveltenative",
        location: "https://github.com/sveltenative/sveltenative",
        state: pin,
      },
    ],
    version: 3,
  });
}

function app({
  bundle = `globalThis.__svelteBundle={version:jg,protocol:${String(protocol)}};var a=1,jg=\`${version}\`,Mg=2;`,
  pin = { version, revision: "abc" },
  project = pbxproj,
  router = false,
  scheme = false,
  draggable = false,
  dragType = false,
}: {
  bundle?: string | null;
  pin?: Record<string, string> | null;
  project?: string;
  router?: boolean;
  scheme?: boolean;
  draggable?: boolean;
  dragType?: boolean;
} = {}): string {
  const cache = path.resolve(import.meta.dirname, "../node_modules/.cache");
  mkdirSync(cache, { recursive: true });
  const root = mkdtempSync(path.join(cache, "doctor-"));
  const plugin = JSON.stringify(
    path.resolve(import.meta.dirname, "../src/vite.ts"),
  );
  writeFileSync(
    path.join(root, "vite.config.ts"),
    `import { svelteNative } from ${plugin};\nexport default { plugins: [svelteNative({ outFile: "ios/HelloApp/JavaScript/app.js" })] };\n`,
  );
  mkdirSync(path.join(root, "src"));
  writeFileSync(
    path.join(root, "src", "App.svelte"),
    [
      router ? "<Router />" : "<txt>Hi</txt>",
      ...(draggable ? ["<txt draggable={{ id: 1 }}>Card</txt>"] : []),
    ].join("\n"),
  );
  mkdirSync(path.join(root, "ios", "HelloApp", "JavaScript"), {
    recursive: true,
  });
  if (bundle != null)
    writeFileSync(
      path.join(root, "ios", "HelloApp", "JavaScript", "app.js"),
      bundle,
    );
  const swiftpm = path.join(
    root,
    "ios",
    "HelloApp.xcodeproj",
    "project.xcworkspace",
    "xcshareddata",
    "swiftpm",
  );
  mkdirSync(swiftpm, { recursive: true });
  writeFileSync(
    path.join(root, "ios", "HelloApp.xcodeproj", "project.pbxproj"),
    project,
  );
  if (pin != null)
    writeFileSync(path.join(swiftpm, "Package.resolved"), resolved(pin));
  writeFileSync(
    path.join(root, "ios", "HelloApp", "Info.plist"),
    [
      "<dict>",
      ...(scheme
        ? [
            "<key>CFBundleURLSchemes</key><array><string>helloapp</string></array>",
          ]
        : []),
      ...(dragType
        ? ["<key>UTTypeIdentifier</key><string>dev.sveltenative.value</string>"]
        : []),
      "</dict>",
    ].join(""),
  );
  return root;
}

function machine({
  xcode = "Xcode 27.2\nBuild version 27C5\n",
  list = devices,
} = {}): (command: string, args: Array<string>) => string {
  return (command, args) => {
    if (command === "xcodebuild" && args[0] === "-version") {
      if (xcode === "")
        throw new Error(
          "xcode-select: error: tool 'xcodebuild' requires Xcode",
        );
      return xcode;
    }
    if (command === "xcrun") return JSON.stringify(list);
    throw new Error(`unexpected ${command} ${args.join(" ")}`);
  };
}

async function report(
  root: string,
  options: { run?: ReturnType<typeof machine>; node?: string } = {},
) {
  const lines: Array<string> = [];
  const { isHealthy } = await doctor({
    root,
    run: options.run ?? machine(),
    node: options.node ?? "24.1.0",
    home: root,
    print: (line: string) => {
      lines.push(line);
    },
  });
  return { isHealthy, lines };
}

describe("sveltenative doctor", () => {
  it("passes a healthy app and prints one line per check", async () => {
    const { isHealthy, lines } = await report(app());
    expect(lines).toEqual([
      "✓ Node 24.1.0",
      "✓ Xcode 27.2",
      "✓ A simulator to run on: iPhone 18 Pro",
      `✓ The bundle at ios/HelloApp/JavaScript/app.js, built with @sveltenative/swiftui ${version} (protocol ${String(protocol)})`,
      "✓ The bundle's folder is in the app's resources",
      `✓ The Swift package resolves to ${version}, the same as the npm package`,
    ]);
    expect(isHealthy).toBe(true);
  }, 60_000);

  it("names the version mismatch and the npm version a broken app needs", async () => {
    const { isHealthy, lines } = await report(
      app({ pin: { version: "0.1.0", revision: "abc" } }),
    );
    expect(isHealthy).toBe(false);
    expect(lines).toContain(
      `✗ The Swift package resolves to 0.1.0, but the npm package is ${version}.`,
    );
    expect(lines).toContain(
      `  Fix: run npm install -D @sveltenative/swiftui@0.1.0 to match the Swift package, or update the Swift package to ${version} in Xcode's Package Dependencies (or from: in project.yml).`,
    );
  }, 60_000);

  it("reports a missing or stale bundle, and a bundle outside the app's resources", async () => {
    const missing = await report(app({ bundle: null }));
    expect(missing.lines).toContain(
      "✗ There's no bundle at ios/HelloApp/JavaScript/app.js.",
    );
    expect(missing.lines).toContain("  Fix: run npm run build.");
    const stale = await report(
      app({
        bundle: 'globalThis.__svelteBundle={version:"0.0.9",protocol:1};',
      }),
    );
    expect(stale.lines).toContain(
      `✗ The bundle was built with @sveltenative/swiftui 0.0.9 (protocol 1), but the installed package is ${version} (protocol ${String(protocol)}).`,
    );
    const file = await report(
      app({
        project:
          '\t\t12 /* app.js in Resources */ = {isa = PBXBuildFile; fileRef = 13 /* app.js */; };\n\t\t13 /* app.js */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.javascript; path = app.js; sourceTree = "<group>"; };\n',
      }),
    );
    expect(file.lines).toContain(
      "✓ The bundle's folder is in the app's resources",
    );
    const outside = await report(app({ project: "", pin: null }));
    expect(outside.lines).toContain(
      "✗ The Xcode project doesn't include the bundle's folder, ios/HelloApp/JavaScript, so the app can't load app.js.",
    );
    expect(outside.lines).toContain(
      "✗ The Xcode project doesn't depend on the SvelteNative package, or Xcode hasn't resolved it yet.",
    );
  }, 60_000);

  it("reports old Node, missing Xcode, and no simulator, each with a fix", async () => {
    const { isHealthy, lines } = await report(app(), {
      node: "20.11.0",
      run: machine({ xcode: "", list: { devices: {} } }),
    });
    expect(isHealthy).toBe(false);
    expect(lines.slice(0, 6)).toEqual([
      "✗ Node 20.11.0 is older than Vite supports.",
      "  Fix: install Node 22.12 or later, or 20.19 or later.",
      "✗ Xcode isn't installed, or xcode-select points at the Command Line Tools.",
      "  Fix: install Xcode 26 or later, then run sudo xcode-select -s /Applications/Xcode.app.",
      "✗ There's no available iPhone simulator.",
      "  Fix: add one in Xcode's Devices and Simulators window.",
    ]);
  }, 60_000);

  it("compares the bridge protocol of a local or checked-out Swift package", async () => {
    const root = app({
      project: `${pbxproj}\t\t33 /* local */ = {isa = XCLocalSwiftPackageReference; relativePath = ../swift; };\n`,
    });
    const sources = path.join(root, "swift", "Sources", "SvelteNative");
    mkdirSync(sources, { recursive: true });
    writeFileSync(
      path.join(sources, "Version.swift"),
      `public nonisolated static let version = "${version}"`,
    );
    writeFileSync(
      path.join(sources, "NodeStore.swift"),
      "nonisolated static let protocolVersion = 3",
    );
    const local = await report(root);
    expect(local.lines).toContain(
      `✓ The Swift package at ${path.join(root, "swift")} is ${version}, the same as the npm package`,
    );
    expect(local.lines).toContain(
      `✗ The Swift package speaks bridge protocol 3, but the bundle needs protocol ${String(protocol)}.`,
    );
    const tagged = app({ pin: { version: "0.1.0", revision: "abc" } });
    const checkout = path.join(
      tagged,
      ".sveltenative",
      "ios",
      "SourcePackages",
      "checkouts",
      "SvelteNative",
      "Sources",
      "SvelteNative",
    );
    mkdirSync(checkout, { recursive: true });
    writeFileSync(
      path.join(checkout, "NodeStore.swift"),
      "final class NodeStore {}",
    );
    const old = await report(tagged);
    expect(old.lines).toContain(
      `✗ The Swift package predates bridge protocol checks, so it can't run a bundle that needs protocol ${String(protocol)}.`,
    );
    expect(old.lines).toContain(
      `  Fix: update the Swift package to ${version}.`,
    );
    const same = app();
    const sameCheckout = path.join(
      same,
      ".sveltenative",
      "ios",
      "SourcePackages",
      "checkouts",
      "SvelteNative",
      "Sources",
      "SvelteNative",
    );
    mkdirSync(sameCheckout, { recursive: true });
    writeFileSync(
      path.join(sameCheckout, "NodeStore.swift"),
      "final class NodeStore {}",
    );
    const sameReport = await report(same);
    expect(sameReport.lines.at(-1)).toBe(
      `  Fix: the Swift and npm packages both say ${version} but come from different commits. Pin the Swift package to the commit the npm package came from, or install a release where both match.`,
    );
  }, 60_000);

  it("warns when an app with a Router registers no URL scheme", async () => {
    const without = await report(app({ router: true }));
    expect(without.isHealthy).toBe(true);
    expect(without.lines).toContain(
      "! The app uses <Router>, but Info.plist registers no URL scheme, so links that start with helloapp:// don't open it.",
    );
    const withScheme = await report(app({ router: true, scheme: true }));
    expect(withScheme.lines.at(-1)).toBe(
      "✓ Info.plist registers a URL scheme for <Router>",
    );
  }, 60_000);

  it("warns when an app with draggable elements doesn't declare their type", async () => {
    const without = await report(app({ draggable: true }));
    expect(without.isHealthy).toBe(true);
    expect(without.lines).toContain(
      "! The app uses draggable, but Info.plist doesn't declare dev.sveltenative.value, the type of dragged values, so iOS doesn't know they're JSON.",
    );
    const declared = await report(app({ draggable: true, dragType: true }));
    expect(declared.lines.at(-1)).toBe(
      "✓ Info.plist declares dev.sveltenative.value for draggable",
    );
    const unused = await report(app());
    expect(unused.lines.join("\n")).not.toContain("draggable");
  }, 60_000);
  it("warns when the app picks its layout by comparing the device idiom", async () => {
    const message =
      "compare the device idiom with phone or pad to pick a layout, so the layout can be wrong on an iPhone Duo, in Split View, or in a resized iPad window.";
    const scripts = app();
    writeFileSync(
      path.join(scripts, "src", "Wide.svelte"),
      '{#if env.idiom === "pad"}<hstack />{/if}',
    );
    mkdirSync(path.join(scripts, "src", "lib"));
    writeFileSync(
      path.join(scripts, "src", "lib", "layout.ts"),
      'export const isPhone = () => "phone" == env.idiom;',
    );
    const both = await report(scripts);
    expect(both.isHealthy).toBe(true);
    expect(both.lines).toContain(
      `! src/lib/layout.ts and src/Wide.svelte ${message}`,
    );
    expect(both.lines).toContain(
      "  Fix: pick the layout from `env.horizontalSizeClass` or `env.viewportWidth`, which follow the space available to the app, or from the size class in Swift.",
    );
    const swift = app();
    writeFileSync(
      path.join(swift, "ios", "HelloApp", "Layout.swift"),
      "let isPad = UIDevice.current.userInterfaceIdiom == .pad",
    );
    const fromSwift = await report(swift);
    expect(fromSwift.lines).toContain(
      "! ios/HelloApp/Layout.swift compares the device idiom with phone or pad to pick a layout, so the layout can be wrong on an iPhone Duo, in Split View, or in a resized iPad window.",
    );
    const other = app();
    writeFileSync(
      path.join(other, "src", "Tv.svelte"),
      '{#if env.idiom === "tv"}<txt>Remote</txt>{/if}',
    );
    const unrelated = await report(other);
    expect(unrelated.lines.join("\n")).not.toContain("idiom");
  }, 60_000);
});

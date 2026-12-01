import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ios, pickSimulator } from "@sveltenative/swiftui/ios";

const devices = {
  devices: {
    "com.apple.CoreSimulator.SimRuntime.iOS-26-4": [
      { udid: "OLD", name: "iPhone 17", state: "Shutdown", isAvailable: true },
    ],
    "com.apple.CoreSimulator.SimRuntime.iOS-27-2": [
      {
        udid: "PAD",
        name: "iPad Pro 13-inch (M5)",
        state: "Booted",
        isAvailable: true,
      },
      {
        udid: "GONE",
        name: "iPhone 18",
        state: "Shutdown",
        isAvailable: false,
      },
      {
        udid: "PRO",
        name: "iPhone 18 Pro",
        state: "Shutdown",
        isAvailable: true,
      },
      { udid: "AIR", name: "iPhone Air", state: "Shutdown", isAvailable: true },
    ],
    "com.apple.CoreSimulator.SimRuntime.watchOS-27-0": [
      {
        udid: "WATCH",
        name: "iPhone-shaped Watch",
        state: "Booted",
        isAvailable: true,
      },
    ],
  },
};

function app(): string {
  const root = mkdtempSync(path.join(tmpdir(), "ios-"));
  mkdirSync(path.join(root, "ios", "HelloApp.xcodeproj"), { recursive: true });
  writeFileSync(path.join(root, "package.json"), "{}");
  return root;
}

function recorder(root: string): {
  commands: Array<string>;
  run: (command: string, args: Array<string>) => string;
} {
  const commands: Array<string> = [];
  const run = (command: string, args: Array<string>): string => {
    const line = [command, ...args].join(" ").replaceAll(root, "<root>");
    commands.push(line);
    if (line.startsWith("xcrun simctl list")) return JSON.stringify(devices);
    if (line.startsWith("xcodebuild -list"))
      return JSON.stringify({ project: { schemes: ["HelloApp"] } });
    if (line.startsWith("xcodebuild build")) {
      const configuration = args[args.indexOf("-configuration") + 1] ?? "";
      mkdirSync(
        path.join(
          root,
          ".sveltenative",
          "ios",
          "Build",
          "Products",
          `${configuration}-iphonesimulator`,
          "HelloApp.app",
        ),
        { recursive: true },
      );
    }
    if (line.startsWith("plutil")) return "com.example.helloapp\n";
    return "";
  };
  return { commands, run };
}

describe("sveltenative ios", () => {
  it("picks a named simulator, then a booted iPhone, then the first iPhone on the newest runtime", () => {
    expect(pickSimulator(devices, "AIR")?.udid).toBe("AIR");
    expect(pickSimulator(devices, "iPhone 17")?.udid).toBe("OLD");
    expect(pickSimulator(devices, "iPhone 18")).toBeUndefined();
    expect(pickSimulator(devices, undefined)?.udid).toBe("PRO");
    const booted = structuredClone(devices);
    booted.devices["com.apple.CoreSimulator.SimRuntime.iOS-26-4"][0]!.state =
      "Booted";
    expect(pickSimulator(booted, undefined)?.udid).toBe("OLD");
  });

  it("finds simulators on a runtime made for one device, like the iPhone Duo's", () => {
    const duo = {
      devices: {
        ...devices.devices,
        "com.apple.CoreSimulator.SimRuntime.iOS-27-3-iPhone19-4": [
          {
            udid: "DUO",
            name: "iPhone Duo",
            state: "Shutdown",
            isAvailable: true,
          },
        ],
      },
    };
    expect(pickSimulator(duo, "DUO")?.udid).toBe("DUO");
    expect(pickSimulator(duo, "iPhone Duo")?.udid).toBe("DUO");
    expect(pickSimulator(duo, undefined)?.udid).toBe("DUO");
  });

  it("builds and launches a Release build with --release", async () => {
    const root = app();
    const { commands, run } = recorder(root);
    await ios(["--release"], { cwd: root, env: {}, run, print: () => {} });
    expect(commands).toContain(
      "xcodebuild build -project <root>/ios/HelloApp.xcodeproj -scheme HelloApp -configuration Release -destination id=PRO -derivedDataPath <root>/.sveltenative/ios -quiet",
    );
    expect(commands.at(-2)).toBe(
      "xcrun simctl install PRO <root>/.sveltenative/ios/Build/Products/Release-iphonesimulator/HelloApp.app",
    );
  });

  it("builds the bundle and the app, then boots, installs, and launches it on the route", async () => {
    const root = app();
    const { commands, run } = recorder(root);
    const output: Array<string> = [];
    await ios(["--route", "/items/2"], {
      cwd: root,
      env: { npm_config_user_agent: "pnpm/10.0.0 node/v24" },
      run,
      print: (line: string) => {
        output.push(line);
      },
    });
    expect(commands).toEqual([
      "xcrun simctl list devices available --json",
      "pnpm run build",
      "xcodebuild -list -json -project <root>/ios/HelloApp.xcodeproj",
      "xcodebuild build -project <root>/ios/HelloApp.xcodeproj -scheme HelloApp -configuration Debug -destination id=PRO -derivedDataPath <root>/.sveltenative/ios -quiet",
      "xcrun simctl bootstatus PRO -b",
      "open -b com.apple.iphonesimulator --args -CurrentDeviceUDID PRO",
      "plutil -extract CFBundleIdentifier raw -o - <root>/.sveltenative/ios/Build/Products/Debug-iphonesimulator/HelloApp.app/Info.plist",
      "xcrun simctl install PRO <root>/.sveltenative/ios/Build/Products/Debug-iphonesimulator/HelloApp.app",
      "xcrun simctl launch --terminate-running-process PRO com.example.helloapp -route /items/2",
    ]);
    expect(output.at(-1)).toBe(
      "Launched com.example.helloapp on iPhone 18 Pro (PRO).",
    );
  });

  it("takes the simulator from the flag or SVELTENATIVE_SIM, and runs npm without a user agent", async () => {
    const root = app();
    const flagged = recorder(root);
    await ios(["--simulator", "iPhone Air"], {
      cwd: root,
      env: { SVELTENATIVE_SIM: "OLD" },
      run: flagged.run,
      print: () => {},
    });
    expect(flagged.commands).toContain("npm run build");
    expect(flagged.commands.at(-1)).toBe(
      "xcrun simctl launch --terminate-running-process AIR com.example.helloapp",
    );
    const environment = recorder(root);
    await ios([], {
      cwd: root,
      env: { SVELTENATIVE_SIM: "OLD" },
      run: environment.run,
      print: () => {},
    });
    expect(environment.commands.at(-1)).toBe(
      "xcrun simctl launch --terminate-running-process OLD com.example.helloapp",
    );
  });

  it("still launches the app when the Simulator app doesn't open", async () => {
    const root = app();
    const { commands, run } = recorder(root);
    const output: Array<string> = [];
    const failing = (command: string, args: Array<string>): string => {
      if (command === "open") {
        commands.push("open");
        throw new Error("Unable to find application");
      }
      return run(command, args);
    };
    await ios([], {
      cwd: root,
      env: {},
      run: failing,
      print: (line: string) => {
        output.push(line);
      },
    });
    expect(commands.at(-1)).toBe(
      "xcrun simctl launch --terminate-running-process PRO com.example.helloapp",
    );
    expect(output.slice(-2)).toEqual([
      "Launched com.example.helloapp on iPhone 18 Pro (PRO).",
      "The Simulator app didn't open, so the app is running on iPhone 18 Pro without a window. Open Simulator from Xcode to see it.",
    ]);
  });

  it("explains what's missing instead of running anything", async () => {
    const empty = mkdtempSync(path.join(tmpdir(), "ios-"));
    const none = recorder(empty);
    await expect(
      ios([], { cwd: empty, env: {}, run: none.run, print: () => {} }),
    ).rejects.toThrow(
      "There's no Xcode project in ios/. Run sveltenative ios from the app's folder.",
    );
    const root = app();
    const missing = recorder(root);
    await expect(
      ios(["--simulator", "iPhone 99"], {
        cwd: root,
        env: {},
        run: missing.run,
        print: () => {},
      }),
    ).rejects.toThrow(
      'No available simulator has the name or UDID "iPhone 99". xcrun simctl list devices available lists them.',
    );
    expect(missing.commands).toEqual([
      "xcrun simctl list devices available --json",
    ]);
    await expect(
      ios(["--sim", "x"], {
        cwd: root,
        env: {},
        run: missing.run,
        print: () => {},
      }),
    ).rejects.toThrow("Unknown option '--sim'");
  });
});

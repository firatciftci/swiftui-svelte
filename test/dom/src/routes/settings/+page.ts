export async function load(): Promise<void> {
  if (Reflect.get(globalThis, "settingsGate") !== true) return;
  Reflect.deleteProperty(globalThis, "settingsGate");
  await new Promise((resolve) => {
    addEventListener("open-settings", resolve, { once: true });
  });
}

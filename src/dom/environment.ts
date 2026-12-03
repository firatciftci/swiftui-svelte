import type { HostEnvironment } from "../web/environment.ts";
import { updateEnvironment } from "../web/environment.ts";

const queries = {
  dark: "(prefers-color-scheme: dark)",
  reduceMotion: "(prefers-reduced-motion: reduce)",
  reduceTransparency: "(prefers-reduced-transparency: reduce)",
  increaseContrast: "(prefers-contrast: more)",
  invertColors: "(inverted-colors: inverted)",
} as const;

const synced = { isSyncing: false };

function isMatching(query: string): boolean {
  return matchMedia(query).matches;
}

function read(): Partial<HostEnvironment> {
  const scheme = isMatching(queries.dark) ? "dark" : "light";
  const root = document.documentElement;
  const chosen = root.classList.contains("dark")
    ? "dark"
    : root.classList.contains("light")
      ? "light"
      : scheme;
  const languages = [...navigator.languages];
  const fontSize = Number(getComputedStyle(root).fontSize.replace("px", ""));
  return {
    colorScheme: chosen,
    systemColorScheme: scheme,
    reduceMotion: isMatching(queries.reduceMotion),
    reduceTransparency: isMatching(queries.reduceTransparency),
    increaseContrast: isMatching(queries.increaseContrast),
    invertColors: isMatching(queries.invertColors),
    locale: navigator.language,
    languages: languages.length > 0 ? languages : [navigator.language],
    timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    layoutDirection:
      getComputedStyle(root).direction === "rtl"
        ? "rightToLeft"
        : "leftToRight",
    scenePhase:
      document.visibilityState === "visible" ? "active" : "background",
    viewportWidth: innerWidth,
    viewportHeight: innerHeight,
    pixelRatio: devicePixelRatio,
    fontScale: Number.isFinite(fontSize) ? fontSize / 16 : 1,
    platform: "web",
    idiom: isMatching("(pointer: coarse)") ? "phone" : "mac",
    onLine: navigator.onLine,
    userAgent: navigator.userAgent,
  };
}

function update(): void {
  updateEnvironment(read());
}

export function syncEnvironment(): void {
  if (typeof window === "undefined" || synced.isSyncing) return;
  synced.isSyncing = true;
  update();
  for (const query of Object.values(queries))
    matchMedia(query).addEventListener("change", update);
  for (const event of ["resize", "online", "offline", "languagechange"])
    addEventListener(event, update);
  document.addEventListener("visibilitychange", update);
  new MutationObserver(update).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "dir", "lang"],
  });
}

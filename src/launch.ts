const launch = Promise.withResolvers<Array<URL>>();
const early: Array<URL> = [];
const state = { isLaunched: false };

export const launched: Promise<Array<URL>> = launch.promise;

export function noteURL(url: URL): void {
  if (!state.isLaunched) early.push(url);
}

export function noteLaunch(): void {
  if (state.isLaunched) return;
  state.isLaunched = true;
  launch.resolve([...early]);
}

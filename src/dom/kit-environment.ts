declare const __SVELTENATIVE_DEV__: boolean | undefined;
declare const __SVELTENATIVE_VERSION__: string | undefined;

export const browser = typeof window !== "undefined";
export const dev = __SVELTENATIVE_DEV__ === true;
export const building = false;
export const version = __SVELTENATIVE_VERSION__ ?? "0";

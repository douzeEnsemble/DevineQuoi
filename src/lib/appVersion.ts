// Version affichée (VER-09) : dernier tag v*, lue à la construction par
// .github/scripts/app-version.mjs et injectée par vite.config.ts.
declare const __APP_VERSION__: string;

export const appVersion: string = __APP_VERSION__;

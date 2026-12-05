/// <reference types="vite/client" />

interface ImportMetaEnv
{
    // Set only by vite/config.dev.mjs: the dev server's LAN address (it binds
    // host: true), so QR codes work from a phone instead of encoding localhost.
    readonly VITE_LAN_ORIGIN?: string;
}

/// <reference types="vite/client" />

/** The icon font's URL: the icons Pace uses, as WOFF2 (see iconFont() in web/vite.config.ts). */
declare module 'pace:icon-font' {
  const url: string;
  export default url;
}

interface ImportMetaEnv {
  /** Where Plaid requests go (see web/vite.config.ts). Unset: this site's own /plaid; empty: off. */
  readonly VITE_PLAID_PROXY?: string;
}

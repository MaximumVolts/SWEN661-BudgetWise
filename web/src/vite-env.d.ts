/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Where Plaid requests go (see web/vite.config.ts). Unset: this site's own /plaid; empty: off. */
  readonly VITE_PLAID_PROXY?: string;
}

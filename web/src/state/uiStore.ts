import { create } from 'zustand';

/** The browser's "Install app" offer (Chromium's beforeinstallprompt event). */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * The web app's own UI state, outside any one page: the phone layout's navigation drawer, whether
 * there's a connection, a new version waiting, and the install offer. (App data and business state
 * stay in the services, reached through ServicesContext; this is only about the browser and chrome.)
 */
interface UiState {
  /** Phones: the "More" drawer with Tools, Settings and the rest. */
  drawerOpen: boolean;
  setDrawerOpen(open: boolean): void;

  online: boolean;
  setOnline(online: boolean): void;

  /** A new version is installed and waiting: calling it switches to it (the page reloads). */
  applyUpdate?: () => void;
  setApplyUpdate(apply: (() => void) | undefined): void;
  /** True once the whole app is cached (it works offline from then on). */
  offlineReady: boolean;
  setOfflineReady(ready: boolean): void;

  installPrompt?: InstallPromptEvent;
  setInstallPrompt(event: InstallPromptEvent | undefined): void;
}

export const useUiStore = create<UiState>()((set) => ({
  drawerOpen: false,
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),

  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  setOnline: (online) => set({ online }),

  applyUpdate: undefined,
  setApplyUpdate: (applyUpdate) => set({ applyUpdate }),
  offlineReady: false,
  setOfflineReady: (offlineReady) => set({ offlineReady }),

  installPrompt: undefined,
  setInstallPrompt: (installPrompt) => set({ installPrompt }),
}));

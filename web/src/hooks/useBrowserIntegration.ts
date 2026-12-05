import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { type InstallPromptEvent, useUiStore } from '../state/uiStore';

/** Everything the app does with the browser itself: connection state, service worker, install offer. */
export function useBrowserIntegration() {
  useOnlineStatus();
  useServiceWorker();
  useInstallPrompt();
}

/** Keeps the store's `online` in step with the browser's connection. */
export function useOnlineStatus(): boolean {
  const online = useUiStore((s) => s.online);
  const setOnline = useUiStore((s) => s.setOnline);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    addEventListener('online', update);
    addEventListener('offline', update);
    update();
    return () => {
      removeEventListener('online', update);
      removeEventListener('offline', update);
    };
  }, [setOnline]);
  return online;
}

/**
 * Registers the service worker (production builds only: in development every file changes all the
 * time). When a new version has installed, the store gets `applyUpdate`, which the "Update
 * available" notice calls; the page reloads once the new worker has taken over. A click on a
 * reminder notification opens Notifications.
 */
export function useServiceWorker() {
  const setApplyUpdate = useUiStore((s) => s.setApplyUpdate);
  const setOfflineReady = useUiStore((s) => s.setOfflineReady);
  const navigate = useNavigate();

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return undefined;
    let live = true;
    // The store keeps the function itself (a Zustand setter, not React's setState).
    const offerUpdate = (worker: ServiceWorker) => live && setApplyUpdate(() => worker.postMessage({ type: 'SKIP_WAITING' }));
    // An installed worker is an update when another one is already active. (Not "when the page has a
    // controller": the very first worker takes control as soon as it activates, and WebKit reports
    // it installed after that, which made a first visit offer an "update".)
    const isUpdate = (registration: ServiceWorkerRegistration, worker: ServiceWorker) => !!registration.active && registration.active !== worker;
    const watch = (registration: ServiceWorkerRegistration) => {
      if (registration.waiting && isUpdate(registration, registration.waiting)) offerUpdate(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state !== 'installed') return;
          // A first install means the app is now cached; otherwise it's an update waiting.
          if (isUpdate(registration, worker)) offerUpdate(worker);
          else if (live) setOfflineReady(true);
        });
      });
    };
    // Under the site's base path (e.g. /SWEN661-BudgetWise/ on GitHub Pages), and only for it.
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).then(watch, () => {});
    void navigator.serviceWorker.ready.then(() => live && setOfflineReady(true));

    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      location.reload();
    };
    const hadController = !!navigator.serviceWorker.controller;
    // Only reload for an update (not when the very first worker takes control).
    if (hadController) navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    const onMessage = (e: MessageEvent<{ type?: string; path?: string }>) => {
      if (e.data?.type === 'OPEN' && e.data.path) void navigate(e.data.path);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => {
      live = false;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      navigator.serviceWorker.removeEventListener('message', onMessage);
    };
  }, [navigate, setApplyUpdate, setOfflineReady]);
}

/** Keeps the browser's "Install app" offer (Chromium) so the app can show its own Install button. */
export function useInstallPrompt() {
  const setInstallPrompt = useUiStore((s) => s.setInstallPrompt);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // shown from the sidebar / Settings instead of the browser's mini-bar
      setInstallPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(undefined);
    addEventListener('beforeinstallprompt', onPrompt);
    addEventListener('appinstalled', onInstalled);
    return () => {
      removeEventListener('beforeinstallprompt', onPrompt);
      removeEventListener('appinstalled', onInstalled);
    };
  }, [setInstallPrompt]);
}

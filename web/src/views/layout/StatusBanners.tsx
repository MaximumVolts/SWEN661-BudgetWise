import { useEffect, useRef } from 'react';
import { useNotice } from '../../state/NoticeContext';
import { useUiStore } from '../../state/uiStore';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';

/**
 * The app's connection and version state: a bar while offline (saying what still works), an
 * "Update available" bar when a new version is ready, and a one-time notice once the app is
 * cached for offline use.
 */
export function StatusBanners() {
  const online = useUiStore((s) => s.online);
  const applyUpdate = useUiStore((s) => s.applyUpdate);
  const offlineReady = useUiStore((s) => s.offlineReady);
  const notify = useNotice();
  const told = useRef(false);

  useEffect(() => {
    if (!offlineReady || told.current || navigator.serviceWorker?.controller) return;
    told.current = true;
    notify('Pace is ready to work offline.');
  }, [offlineReady, notify]);

  return (
    <div className="banners">
      {!online && (
        <div className="banner banner--offline" role="status">
          <Icon name="cloud-off" size={20} />
          <span>You’re offline. Your budgets, bills and goals still work; bank data shows as of the last sync.</span>
        </div>
      )}
      {applyUpdate && (
        <div className="banner banner--update" role="status">
          <Icon name="system-update" size={20} />
          <span>A new version of Pace is ready.</span>
          <Button variant="secondary" onClick={applyUpdate}>
            Update now
          </Button>
        </div>
      )}
    </div>
  );
}

/** "Install Pace" when the browser offers it (Chromium); hidden otherwise or once installed. */
export function InstallButton({ variant = 'secondary' }: { variant?: 'secondary' | 'ghost' }) {
  const prompt = useUiStore((s) => s.installPrompt);
  const setPrompt = useUiStore((s) => s.setInstallPrompt);
  if (!prompt) return null;
  const install = async () => {
    await prompt.prompt();
    await prompt.userChoice.catch(() => undefined);
    setPrompt(undefined);
  };
  return (
    <Button variant={variant} icon="install-desktop" onClick={install}>
      Install app
    </Button>
  );
}

import { type ReactNode, useEffect } from 'react';
import type { AppServices } from '../../../src/services/appServices';
import { ServicesProvider, useServices } from '../../../src/state/ServicesContext';
import { SessionProvider } from '../../../src/state/SessionContext';
import { DialogProvider } from './DialogContext';
import { NoticeProvider } from './NoticeContext';
import { PreferencesProvider } from './PreferencesContext';
import { ShortcutsProvider } from './ShortcutsContext';

/** Keeps bill reminders scheduled while Pace is open (when to reschedule is BillReminderService's decision). */
function BillReminderScheduler() {
  const { reminders } = useServices();
  useEffect(() => reminders.keepScheduled(), [reminders]);
  return null;
}

/**
 * The web app's shared state as nested context providers: the services (dependency injection)
 * and the session are the shared ones from src/state; display preferences, notices, dialogs and
 * shortcuts are the browser versions. Browser/UI state lives in the Zustand store (uiStore.ts).
 */
export function AppProviders({ services, children }: { services: AppServices; children: ReactNode }) {
  useEffect(() => () => services.stop(), [services]);
  return (
    <ServicesProvider services={services}>
      <SessionProvider>
        <PreferencesProvider>
          <NoticeProvider>
            <DialogProvider>
              <ShortcutsProvider>
                <BillReminderScheduler />
                {children}
              </ShortcutsProvider>
            </DialogProvider>
          </NoticeProvider>
        </PreferencesProvider>
      </SessionProvider>
    </ServicesProvider>
  );
}

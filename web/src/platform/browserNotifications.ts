import type { DeviceNotifications } from '../../../src/repositories/deviceNotifications';

type Note = { id: number; title: string; body: string };

/** Longest a timer can wait (setTimeout's limit is about 24.8 days). */
const MAX_DELAY_MS = 2_147_483_647;

/** The app's icon, under the site's base path. */
const ICON = `${import.meta.env.BASE_URL}icons/icon-192.png`;

/**
 * System notifications from the browser (the Notifications API). Shown through the service worker
 * when there is one, which is the only way on Android and lets a click bring Pace back. Like the
 * desktop app, scheduled reminders fire while Pace is open in a tab or as an installed app; the
 * app schedules them again each time it starts.
 */
export class BrowserNotifications implements DeviceNotifications {
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  async requestPermission() {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    return (await Notification.requestPermission()) === 'granted';
  }

  async show(n: Note) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const options: NotificationOptions = { body: n.body, tag: `pace-${n.id}`, icon: ICON, badge: ICON };
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(n.title, options);
    else new Notification(n.title, options);
  }

  async schedule(n: Note & { at: Date }) {
    clearTimeout(this.timers.get(n.id));
    const delay = n.at.getTime() - Date.now();
    if (delay > MAX_DELAY_MS) return; // rescheduled the next time Pace opens
    this.timers.set(
      n.id,
      setTimeout(() => {
        this.timers.delete(n.id);
        void this.show(n);
      }, Math.max(0, delay)),
    );
  }

  async cancelAll() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }
}

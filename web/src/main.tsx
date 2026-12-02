import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/pages.css';

const root = createRoot(document.getElementById('root')!);

/** Shown instead of the app when it's already open in another tab or window. */
function OpenElsewhere() {
  return (
    <main className="open-elsewhere">
      <h1>Pace is open in another tab</h1>
      <p>Pace keeps your data on this device, so it runs in one tab at a time. Close the other tab, then reload this one.</p>
      <button type="button" className="btn btn--primary" onClick={() => location.reload()}>
        Reload
      </button>
    </main>
  );
}

const render = () =>
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// The database lives in this tab's memory and is saved to the device: two tabs would overwrite each
// other's changes, so the app runs in the tab that holds the lock (released when the tab closes).
if ('locks' in navigator) {
  void navigator.locks.request('pace-app', { ifAvailable: true }, (lock) => {
    if (!lock) {
      root.render(<OpenElsewhere />);
      return undefined;
    }
    render();
    return new Promise<void>(() => {}); // held for as long as this tab is open
  });
} else {
  render();
}

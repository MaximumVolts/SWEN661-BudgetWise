import { Outlet } from 'react-router';
import { useJourneyController } from '../../../../src/controllers/journeyController';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { Icon } from '../../ui/Icon';
import { Brand } from './Brand';
import { StatusBanners } from './StatusBanners';

const STEPS = ['Your account', 'Your priorities', 'Connect your bank'];

/**
 * The frame for signing in and setting up: on wide windows a brand panel with the sign-up steps
 * beside the form; on phones the form alone under the logo.
 */
export function JourneyLayout() {
  const journey = useJourneyController();
  useKeyboardShortcuts((command) => journey.runShortcut(command), { singleKey: false });
  return (
    <div className="journey">
      <aside className="journey__panel" aria-label="About Pace">
        <Brand />
        <div className="journey__pitch">
          <p className="journey__headline">Budgets, bills and goals that keep pace with you.</p>
          <p className="journey__lede">Your data stays on this device. Bank data comes from Plaid’s sandbox, with test banks only.</p>
        </div>
        <ol className="journey__steps" aria-label="Sign-up steps">
          {STEPS.map((label, i) => {
            const step = i + 1;
            const state = step < journey.step ? 'done' : step === journey.step ? 'current' : 'todo';
            return (
              <li key={label} className={`journey__step journey__step--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
                <span className="journey__step-dot">{state === 'done' ? <Icon name="check" size={16} /> : step}</span>
                {label}
                {state === 'done' && <span className="visually-hidden"> (done)</span>}
              </li>
            );
          })}
        </ol>
      </aside>
      <div className="journey__main">
        <StatusBanners />
        <main id="main" tabIndex={-1} className="journey__content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

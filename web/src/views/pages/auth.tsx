import { type ConnectBankController, useConnectBankController } from '../../../../src/controllers/connectBankController';
import { type CreateAccountController, useCreateAccountController } from '../../../../src/controllers/createAccountController';
import { type ForgotPasswordController, useForgotPasswordController } from '../../../../src/controllers/forgotPasswordController';
import { type OnboardingController, useOnboardingController } from '../../../../src/controllers/onboardingController';
import { type SignInController, useSignInController } from '../../../../src/controllers/signInController';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button } from '../../ui/Button';
import { Checkbox, Form, SelectField, Switch, TextField } from '../../ui/fields';
import { Icon } from '../../ui/Icon';
import { Card } from '../../ui/page';

/** Signing in, creating an account, resetting a password, and the two setup steps. */

function AuthHeading({ title, lede }: { title: string; lede?: string }) {
  useDocumentTitle(title);
  return (
    <div className="auth__heading">
      <h1 className="auth__title">{title}</h1>
      {lede && <p className="auth__lede">{lede}</p>}
    </div>
  );
}

// ── Sign in ───────────────────────────────────────────────────────────────────

export function SignInPage({ c }: { c: SignInController }) {
  return (
    <div className="auth">
      <AuthHeading title="Welcome back" lede="Sign in to see where your money is heading." />
      <Form onSubmit={c.signIn} errors={c.fieldErrors} label="Sign in">
        <TextField name="username" label="Username" value={c.username} onChange={c.setUsername} error={c.fieldErrors.username} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
        <TextField name="password" label="Password" type="password" value={c.password} onChange={c.setPassword} error={c.fieldErrors.password} autoComplete="current-password" />
        <div className="auth__row-end">
          <Button variant="link" onClick={c.forgotPassword}>
            Forgot password?
          </Button>
        </div>
        <Button type="submit" block busy={c.submitting}>
          {c.submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </Form>
      <p className="auth__switch">
        New to Pace?{' '}
        <Button variant="link" onClick={c.createAccount}>
          Create an account
        </Button>
      </p>
    </div>
  );
}

export const SignInRoute = () => <SignInPage c={useSignInController()} />;

// ── Create account ────────────────────────────────────────────────────────────

export function CreateAccountPage({ c }: { c: CreateAccountController }) {
  const e = c.fieldErrors;
  return (
    <div className="auth">
      <AuthHeading title="Start your Pace account" lede="Your account is stored only on this device." />
      <Form onSubmit={c.create} errors={e} label="Create account">
        <fieldset className="fieldset">
          <legend className="fieldset__legend">You</legend>
          <TextField name="name" label="Name" value={c.form.name} onChange={c.set('name')} error={e.name} autoComplete="name" autoCapitalize="words" />
          <TextField
            name="username"
            label="Username"
            value={c.form.username}
            onChange={c.set('username')}
            error={e.username}
            hint="3–30 letters, numbers, dots, dashes or underscores"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
          <div className="form__pair">
            <TextField name="password" label="Password" type="password" value={c.form.password} onChange={c.set('password')} error={e.password} hint="At least 8 characters, with a letter and a number" autoComplete="new-password" />
            <TextField name="confirmPassword" label="Confirm password" type="password" value={c.form.confirmPassword} onChange={c.set('confirmPassword')} error={e.confirmPassword} autoComplete="new-password" />
          </div>
        </fieldset>
        <fieldset className="fieldset">
          <legend className="fieldset__legend">Security question</legend>
          <p className="fieldset__lede">Used to reset your password if you forget it.</p>
          <SelectField
            name="securityQuestion"
            label="Question"
            value={c.form.securityQuestion}
            options={c.securityQuestions.map((q) => ({ id: q, label: q }))}
            onChange={c.set('securityQuestion')}
            placeholder="Choose a question"
            error={e.securityQuestion}
          />
          <TextField name="securityAnswer" label="Answer" value={c.form.securityAnswer} onChange={c.set('securityAnswer')} error={e.securityAnswer} hint="Not case-sensitive" autoComplete="off" />
        </fieldset>
        <fieldset className="fieldset">
          <legend className="fieldset__legend">Plaid sandbox keys</legend>
          <p className="fieldset__lede">
            Pace links Plaid’s test bank with your own free sandbox keys. Find them at dashboard.plaid.com → Developers → Keys. Use the Sandbox secret, never Production.
          </p>
          <TextField name="plaidClientId" label="Client ID" value={c.form.plaidClientId} onChange={c.set('plaidClientId')} error={e.plaidClientId} autoCapitalize="none" spellCheck={false} autoComplete="off" />
          <TextField
            name="plaidSecret"
            label="Sandbox secret"
            type="password"
            value={c.form.plaidSecret}
            onChange={c.set('plaidSecret')}
            error={e.plaidSecret}
            hint="Stored only on this device, with your account"
            autoComplete="off"
          />
        </fieldset>
        <Button type="submit" block busy={c.submitting}>
          {c.submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </Form>
      <p className="auth__switch">
        Already have an account?{' '}
        <Button variant="link" onClick={c.back}>
          Sign in
        </Button>
      </p>
    </div>
  );
}

export const CreateAccountRoute = () => <CreateAccountPage c={useCreateAccountController()} />;

// ── Forgot password ───────────────────────────────────────────────────────────

export function ForgotPasswordPage({ c }: { c: ForgotPasswordController }) {
  const e = c.fieldErrors;
  const step2 = c.question !== undefined;
  return (
    <div className="auth">
      <Button variant="ghost" icon="arrow-back" onClick={c.back} className="auth__back">
        Back
      </Button>
      <AuthHeading title="Reset your password" lede={step2 ? 'Answer your security question, then choose a new password.' : 'Enter your username to see your security question.'} />
      {!step2 ? (
        <Form onSubmit={c.lookUp} errors={e} label="Find your account">
          <TextField name="username" label="Username" value={c.username} onChange={c.setUsername} error={e.username} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
          <Button type="submit" block busy={c.submitting}>
            Continue
          </Button>
        </Form>
      ) : (
        <Form onSubmit={c.reset} errors={e} label="Choose a new password">
          <Card tone="panel">
            <p className="eyebrow">Security question</p>
            <p className="auth__question">{c.question}</p>
          </Card>
          <TextField name="securityAnswer" label="Answer" value={c.answer} onChange={c.setAnswer} error={e.securityAnswer} hint="Not case-sensitive" autoComplete="off" autoFocus />
          <TextField name="password" label="New password" type="password" value={c.password} onChange={c.setPassword} error={e.password} hint="At least 8 characters, with a letter and a number" autoComplete="new-password" />
          <TextField name="confirmPassword" label="Confirm new password" type="password" value={c.confirm} onChange={c.setConfirm} error={e.confirmPassword} autoComplete="new-password" />
          <Button type="submit" block busy={c.submitting}>
            Reset password
          </Button>
        </Form>
      )}
      <p className="auth__switch">
        Remembered it?{' '}
        <Button variant="link" onClick={c.signIn}>
          Sign in
        </Button>
      </p>
    </div>
  );
}

export const ForgotPasswordRoute = () => <ForgotPasswordPage c={useForgotPasswordController()} />;

// ── Onboarding ────────────────────────────────────────────────────────────────

export function OnboardingPage({ c }: { c: OnboardingController }) {
  return (
    <div className="auth auth--wide">
      {c.back && (
        <Button variant="ghost" icon="arrow-back" onClick={c.back} className="auth__back">
          Back
        </Button>
      )}
      <AuthHeading title="What should Pace help with?" lede="Pick as many as you like. You can change this later." />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {(options) => (
          <Form onSubmit={c.next} errors={{}} label="Your priorities">
            <fieldset className="fieldset">
              <legend className="fieldset__legend">Priorities</legend>
              <div className="chips">
                {options.priorities.map((p) => {
                  const on = c.selected.has(p.id);
                  return (
                    <button key={p.id} type="button" className={on ? 'chip is-selected' : 'chip'} aria-pressed={on} onClick={() => c.toggle(p.id)}>
                      {on && <Icon name="check" size={18} />}
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <fieldset className="fieldset">
              <legend className="fieldset__legend">How are you paid?</legend>
              <div className="radio-cards">
                {options.incomeOptions.map((o) => (
                  <label key={o.id} className={c.income === o.id ? 'radio-card is-selected' : 'radio-card'}>
                    <input type="radio" name="income" checked={c.income === o.id} onChange={() => c.setIncome(o.id)} />
                    <span>
                      <span className="radio-card__title">{o.title}</span>
                      <span className="radio-card__sub">{o.subtitle}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Switch label="Show patterns and icons on charts" description="Colorblind mode: statuses use shapes and patterns as well as color." checked={c.chartPatterns} onChange={c.setChartPatterns} />
            <div className="form__actions">
              <Button variant="ghost" onClick={c.skip}>
                Skip for now
              </Button>
              <Button type="submit">Continue</Button>
            </div>
          </Form>
        )}
      </AsyncContent>
    </div>
  );
}

export const OnboardingRoute = () => <OnboardingPage c={useOnboardingController()} />;

// ── Connect bank ──────────────────────────────────────────────────────────────

export function ConnectBankPage({ c }: { c: ConnectBankController }) {
  return (
    <div className="auth">
      <Button variant="ghost" icon="arrow-back" onClick={c.back} className="auth__back">
        Back
      </Button>
      <AuthHeading title="Connect your bank" lede="Pace reads balances and transactions through Plaid. This version links Plaid’s sandbox test bank only: no real accounts." />
      <Card tone="panel">
        <ul className="feature-list">
          <li>
            <Icon name="lock-outline" size={20} /> Read-only: Pace can’t move money.
          </li>
          <li>
            <Icon name="devices" size={20} /> Your data stays on this device.
          </li>
          <li>
            <Icon name="link-off" size={20} /> Disconnect any time from Profile.
          </li>
        </ul>
      </Card>
      <Checkbox label="I agree to let Pace read the test bank’s data through Plaid." checked={c.agreed} onChange={c.setAgreed} />
      <div className="form__actions form__actions--stack">
        <Button icon="account-balance" onClick={c.connect} busy={c.connecting} disabled={!c.agreed} block>
          {c.connecting ? 'Connecting…' : 'Connect test bank'}
        </Button>
        <Button variant="ghost" onClick={c.notNow} block>
          Not now
        </Button>
      </div>
    </div>
  );
}

export const ConnectBankRoute = () => <ConnectBankPage c={useConnectBankController()} />;

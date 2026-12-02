import { type NotificationsController, useNotificationsController } from '../../../../src/controllers/notificationsController';
import { type ProfileController, useProfileController } from '../../../../src/controllers/profileController';
import { type SettingsController, useSettingsController } from '../../../../src/controllers/settingsController';
import { type StatementsController, useStatementsController } from '../../../../src/controllers/statementsController';
import { formatMoney, signedMoney } from '../../../../src/models/money';
import type { NotificationKind } from '../../../../src/models/notification';
import { STATEMENT_FORMAT_INFO, STATEMENT_FORMATS, statementNet } from '../../../../src/models/statement';
import { AsyncContent } from '../../ui/AsyncContent';
import { Button } from '../../ui/Button';
import { Form, SelectField, Switch, TextField } from '../../ui/fields';
import { Icon, type IconName } from '../../ui/Icon';
import { Card, EmptyState, List, ListRow, Page, PageHeader, Section, Stat } from '../../ui/page';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { InstallButton } from '../layout/StatusBanners';

// ── Notifications ─────────────────────────────────────────────────────────────

const KIND_ICON: Record<NotificationKind, IconName> = { overdue: 'error-outline', overBudget: 'warning', nearLimit: 'speed', reminder: 'event' };

export function NotificationsPage({ c }: { c: NotificationsController }) {
  return (
    <Page>
      <PageHeader
        title="Notifications"
        onBack={c.close}
        actions={
          <>
            <Button variant="secondary" icon="done-all" onClick={c.markAllRead}>
              Mark all read
            </Button>
            <Button variant="ghost" icon="settings" onClick={c.openSettings} aria-label="Notification settings">
              Settings
            </Button>
          </>
        }
      />
      <SegmentedControl label="Show" options={c.filterLabels} selected={c.filter} onSelect={c.setFilter} block />
      <AsyncContent state={c.state} onRetry={c.reload}>
        {(d) =>
          d.items.length === 0 ? (
            <EmptyState icon="notifications-none" title="You’re all caught up" />
          ) : (
            <ul className="notifications" aria-label="Notifications">
              {d.items.map((n) => (
                <li key={n.id} className={n.isNew ? 'card notification is-new' : 'card notification'}>
                  <button type="button" className="notification__main" onClick={() => void c.open(n)}>
                    <span className={`notification__icon notification__icon--${n.kind}`}>
                      <Icon name={KIND_ICON[n.kind]} size={20} />
                    </span>
                    <span className="notification__text">
                      <span className="eyebrow">
                        {n.metaLabel}
                        {n.isNew && <span className="tag">New</span>}
                      </span>
                      <span className="notification__title">{n.title}</span>
                      <span className="notification__body">{n.body}</span>
                    </span>
                  </button>
                  {(n.primaryActionLabel || n.secondaryActionLabel) && (
                    <div className="notification__actions">
                      {n.primaryActionLabel && <Button onClick={() => void c.runPrimary(n)}>{n.primaryActionLabel}</Button>}
                      {n.secondaryActionLabel && (
                        <Button variant="secondary" onClick={() => void c.open(n)}>
                          {n.secondaryActionLabel}
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </AsyncContent>
    </Page>
  );
}

export const NotificationsRoute = () => <NotificationsPage c={useNotificationsController()} />;

// ── Settings ──────────────────────────────────────────────────────────────────

export function SettingsPage({ c }: { c: SettingsController }) {
  return (
    <Page>
      <PageHeader title="Settings" onBack={c.close} />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {() => {
          const d = c.data!;
          return (
            <div className="settings">
              <button type="button" className="card card--button profile-card" onClick={c.openProfile}>
                <span className="avatar avatar--large" aria-hidden>
                  {d.initials}
                </span>
                <span>
                  <span className="profile-card__name">{d.name}</span>
                  <span className="muted">@{d.username}</span>
                </span>
                <Icon name="chevron-right" />
              </button>

              <Section title="Accounts & data">
                <List>
                  <ListRow icon="account-balance" title="Linked accounts" subtitle={`${d.connectedAccountCount} connected`} onClick={c.openAccounts} chevron />
                  <ListRow icon="account-balance-wallet" title="Budget categories" onClick={c.openBudgetCategories} chevron />
                  <ListRow icon="description" title="Statements" subtitle="Download a month as PDF or CSV" onClick={c.openStatements} chevron />
                </List>
              </Section>

              <Section title="Display">
                <Card>
                  <ListRowButton icon="palette" title="Theme" value={d.themeLabel} onClick={c.pickTheme} />
                  <Switch label="High contrast" description="Darker text and stronger outlines." checked={d.highContrast} onChange={(v) => void c.toggle('highContrast', v)} />
                  <Switch label="Colorblind mode" description="Blue and orange for status, with shapes and patterns." checked={d.colorblindMode} onChange={(v) => void c.toggle('colorblindMode', v)} />
                  <Switch label="Show values on charts" checked={d.showChartValues} onChange={(v) => void c.toggle('showChartValues', v)} />
                  <Switch label="Turn off animations" description="Also off when your device asks for reduced motion." checked={d.reduceMotion} onChange={(v) => void c.toggle('reduceMotion', v)} />
                  <Switch label="Keep messages on screen" description="Messages stay until you close them." checked={d.keepNotices} onChange={(v) => void c.toggle('keepNotices', v)} />
                  <Switch label="Single-key shortcuts" description="Press ? for the shortcuts list. Ctrl / ⌘ shortcuts always work." checked={d.singleKeyShortcuts} onChange={(v) => void c.toggle('singleKeyShortcuts', v)} />
                </Card>
              </Section>

              <Section title="Notifications">
                <Card>
                  <ListRowButton icon="notifications-none" title="Bill reminders" value={d.billReminder.label} onClick={c.pickReminder} />
                  <Switch label="Budget alerts" description="When a budget is near or over its limit." checked={d.budgetAlerts} onChange={(v) => void c.toggle('budgetAlerts', v)} />
                  <div className="settings__inline-action">
                    <Button variant="secondary" icon="notifications-active" onClick={c.sendTestReminder}>
                      Send a test reminder
                    </Button>
                  </div>
                </Card>
              </Section>

              <Section title="App">
                <Card>
                  <p className="muted small">Pace works offline once loaded. Install it to open it like any other app.</p>
                  <InstallButton />
                </Card>
              </Section>

              <div className="button-row">
                <Button variant="secondary" icon="logout" onClick={c.signOut}>
                  Sign out
                </Button>
                <Button variant="danger" icon="delete-forever" onClick={c.deleteAccount}>
                  Delete account
                </Button>
              </div>
              <p className="muted small center">{d.footerLabel}</p>
            </div>
          );
        }}
      </AsyncContent>
    </Page>
  );
}

/** A setting that opens a picker: its name, and its current value. */
function ListRowButton({ icon, title, value, onClick }: { icon: IconName; title: string; value: string; onClick(): void }) {
  return (
    <button type="button" className="setting-button" onClick={onClick} aria-haspopup="dialog">
      <Icon name={icon} />
      <span className="setting-button__title">{title}</span>
      <span className="muted">{value}</span>
      <Icon name="chevron-right" />
    </button>
  );
}

export const SettingsRoute = () => <SettingsPage c={useSettingsController()} />;

// ── Profile ───────────────────────────────────────────────────────────────────

export function ProfilePage({ c }: { c: ProfileController }) {
  const e = c.fieldErrors;
  return (
    <Page>
      <PageHeader title="Profile" onBack={c.back} />
      <AsyncContent state={c.state} onRetry={c.reload} skeleton="cards">
        {({ banks }) => (
          <div className="two-col two-col--even">
            <Section title="Your details" className="two-col__main">
              <Card>
                <Form onSubmit={c.save} errors={e} label="Your details">
                  <div className="profile-card">
                    <span className="avatar avatar--large" aria-hidden>
                      {c.profile?.initials}
                    </span>
                    <span>
                      <span className="profile-card__name">@{c.profile?.username}</span>
                      <span className="muted small">{c.profile?.signInMethod}</span>
                    </span>
                  </div>
                  <TextField name="name" label="Name" value={c.fields.name} onChange={c.setName} error={e.name} autoComplete="name" />
                  <TextField name="plaidClientId" label="Plaid client ID" value={c.fields.clientId} onChange={c.setClientId} error={e.plaidClientId} autoCapitalize="none" spellCheck={false} autoComplete="off" />
                  <TextField
                    name="plaidSecret"
                    label="Plaid sandbox secret"
                    type="password"
                    value={c.fields.secret}
                    onChange={c.setSecret}
                    error={e.plaidSecret}
                    hint={c.profile?.hasPlaidSecret ? 'A secret is saved. Leave this empty to keep it.' : 'Needed to connect a bank.'}
                    autoComplete="off"
                  />
                  <div className="form__actions">
                    {c.justSaved && (
                      <span className="saved" role="status">
                        <Icon name="check" size={18} /> Saved
                      </span>
                    )}
                    <Button type="submit" busy={c.submitting}>
                      Save
                    </Button>
                  </div>
                </Form>
              </Card>
            </Section>
            <Section title="Bank connections" className="two-col__side">
              {banks.length === 0 ? (
                <EmptyState icon="account-balance" title="No bank connected" />
              ) : (
                <List>
                  {banks.map((b) => (
                    <ListRow
                      key={b.itemId}
                      iconKey="bank"
                      title={b.institutionName}
                      subtitle={`${b.accountCount} account${b.accountCount === 1 ? '' : 's'} · linked ${b.linkedOnLabel}${b.isSandbox ? ' · Sandbox' : ''}`}
                      trailing={
                        <Button variant="ghost" icon="link-off" onClick={() => void c.removeBank(b)} busy={c.removing === b.itemId} aria-label={`Remove ${b.institutionName}`}>
                          Remove
                        </Button>
                      }
                    />
                  ))}
                </List>
              )}
              <Button variant="secondary" icon="add-link" onClick={c.connectBank} busy={c.connecting}>
                Connect the test bank
              </Button>
            </Section>
          </div>
        )}
      </AsyncContent>
    </Page>
  );
}

export const ProfileRoute = () => <ProfilePage c={useProfileController()} />;

// ── Statements ────────────────────────────────────────────────────────────────

export function StatementsPage({ c }: { c: StatementsController }) {
  return (
    <Page>
      <PageHeader title="Statements" subtitle="A month of transactions, for one account or all of them." onBack={c.back} />
      <AsyncContent state={c.options.state} onRetry={c.options.reload} skeleton="none">
        {(o) => (
          <div className="two-col two-col--even">
            <Card className="two-col__main">
              <form
                className="form"
                aria-label="Statement"
                onSubmit={(e) => {
                  e.preventDefault();
                  void c.download();
                }}
              >
                <SelectField name="account" label="Account" value={c.accountId} options={o.accounts} onChange={c.setAccountId} />
                <SelectField name="month" label="Month" value={c.month} options={o.months} onChange={c.setMonth} />
                <fieldset className="fieldset">
                  <legend className="fieldset__legend">Format</legend>
                  <SegmentedControl label="Format" options={STATEMENT_FORMATS.map((f) => STATEMENT_FORMAT_INFO[f].label)} selected={STATEMENT_FORMATS.indexOf(c.format)} onSelect={(i) => c.setFormat(STATEMENT_FORMATS[i])} />
                </fieldset>
                <Button type="submit" icon="download" busy={c.downloading} disabled={!c.month}>
                  {c.format === 'pdf' ? 'Save as PDF' : 'Download CSV'}
                </Button>
              </form>
            </Card>
            <Section title="Preview" className="two-col__side">
              <AsyncContent state={c.preview.state} onRetry={c.preview.reload}>
                {(s) =>
                  !s ? null : (
                    <Card>
                      <p className="eyebrow">
                        {s.accountLabel} · {s.periodLabel}
                      </p>
                      <div className="stat-row stat-row--compact">
                        <Stat label="Money in" value={formatMoney(s.moneyIn)} />
                        <Stat label="Money out" value={formatMoney(s.moneyOut)} />
                        <Stat label="Net" value={signedMoney(statementNet(s))} />
                      </div>
                      <p className="muted small">
                        {s.lines.length} transaction{s.lines.length === 1 ? '' : 's'}
                      </p>
                    </Card>
                  )
                }
              </AsyncContent>
            </Section>
          </div>
        )}
      </AsyncContent>
    </Page>
  );
}

export const StatementsRoute = () => <StatementsPage c={useStatementsController()} />;

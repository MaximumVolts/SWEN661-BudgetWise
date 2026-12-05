import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useKeyboardController } from '../../../../src/controllers/keyboardController';
import { type ShellController, useShellController } from '../../../../src/controllers/shellController';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { useLayout } from '../../hooks/useMediaQuery';
import { useUiStore } from '../../state/uiStore';
import { IconButton } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Modal } from '../../ui/Modal';
import { Brand } from './Brand';
import { GlobalSearch } from './GlobalSearch';
import { ACCOUNT_NAV, MAIN_NAV, type NavItem, TOOL_NAV } from './navItems';
import { SectionLink } from './SectionLink';
import { ShortcutsHelp } from './ShortcutsHelp';
import { InstallButton, StatusBanners } from './StatusBanners';

/**
 * The frame around every signed-in page. Navigation changes with the window:
 *  - phones (< 768 px): a top bar and a bottom tab bar with the five main sections; "More" opens a
 *    drawer with Tools, Notifications and Settings;
 *  - tablets (768–1023 px): a rail of icons with short labels down the side;
 *  - desktops (≥ 1024 px): the full sidebar (sections, tools, who's signed in) and a top bar with
 *    the breadcrumb and search.
 */
export function AppShell() {
  const shell = useShellController();
  const keys = useKeyboardController();
  const layout = useLayout();
  const searchRef = useRef<HTMLInputElement>(null);
  const drawerOpen = useUiStore((s) => s.drawerOpen);
  const setDrawerOpen = useUiStore((s) => s.setDrawerOpen);
  useFocusOnNavigation();

  useKeyboardShortcuts(
    (command) => {
      // Ctrl/⌘ + K goes to the search box when there is one (desktop).
      if (command.kind === 'search' && searchRef.current) {
        searchRef.current.focus();
        return;
      }
      keys.run(command);
    },
    { singleKey: keys.singleKeyShortcuts },
  );

  const open = (item: NavItem) => {
    setDrawerOpen(false);
    shell.open(item.section);
  };
  const link = (item: NavItem, className: string, label?: 'short') => (
    <SectionLink
      key={item.section}
      item={item}
      current={shell.section === item.section}
      onOpen={() => open(item)}
      className={className}
      badge={item.section === 'notifications' ? shell.unreadCount : undefined}
    >
      {label === 'short' ? <span className="nav-label">{item.short}</span> : undefined}
    </SectionLink>
  );

  return (
    <div className={`shell shell--${layout}`}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      {layout !== 'phone' && (
        <nav className="sidebar" aria-label="Main">
          <Brand compact={layout === 'tablet'} onClick={shell.openHome} />
          <ul className="sidebar__list">
            {MAIN_NAV.map((item) => (
              <li key={item.section}>{link(item, 'sidebar__link', layout === 'tablet' ? 'short' : undefined)}</li>
            ))}
          </ul>
          <p className="sidebar__group">Tools</p>
          <ul className="sidebar__list">
            {TOOL_NAV.map((item) => (
              <li key={item.section}>{link(item, 'sidebar__link', layout === 'tablet' ? 'short' : undefined)}</li>
            ))}
          </ul>
          <ul className="sidebar__list sidebar__list--end">
            {ACCOUNT_NAV.map((item) => (
              <li key={item.section}>{link(item, 'sidebar__link', layout === 'tablet' ? 'short' : undefined)}</li>
            ))}
          </ul>
          {layout === 'desktop' && <SidebarFooter shell={shell} />}
        </nav>
      )}

      <div className="shell__main">
        <header className="topbar">
          {layout === 'phone' ? (
            <Brand onClick={shell.openHome} />
          ) : (
            <nav aria-label="Breadcrumb" className="crumbs">
              <ol>
                <li>{shell.crumbs.group}</li>
                <li aria-current="page">{shell.crumbs.title}</li>
              </ol>
            </nav>
          )}
          {layout === 'desktop' && <GlobalSearch ref={searchRef} shell={shell} />}
          <div className="topbar__actions">
            {layout !== 'desktop' && <IconButton icon="search" label="Search transactions" onClick={() => keys.run({ kind: 'search' })} />}
            <IconButton icon="notifications-none" label="Notifications" badge={shell.unreadCount} onClick={shell.openNotifications} />
            {layout !== 'phone' && <IconButton icon="keyboard" label="Keyboard shortcuts" onClick={shell.openShortcuts} className="hide-coarse" />}
            {/* Named by its text (WCAG 2.5.3): the initials are decoration, the name says whose profile. */}
            <button type="button" className="avatar" onClick={shell.openProfile} title="Profile">
              <span aria-hidden>{shell.profile?.initials ?? ''}</span>
              <span className="visually-hidden">Profile{shell.profile ? `: ${shell.profile.name}` : ''}</span>
            </button>
          </div>
        </header>
        <StatusBanners />
        <main id="main" tabIndex={-1} className="content">
          <Outlet />
        </main>
      </div>

      {layout === 'phone' && (
        <nav className="tabbar" aria-label="Main">
          <ul>
            {MAIN_NAV.map((item) => (
              <li key={item.section}>{link(item, 'tabbar__link', 'short')}</li>
            ))}
            <li>
              <button type="button" className={drawerOpen ? 'tabbar__link is-current' : 'tabbar__link'} aria-haspopup="dialog" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
                <span className="nav-icon">
                  <Icon name="menu" />
                </span>
                <span className="nav-label">More</span>
              </button>
            </li>
          </ul>
        </nav>
      )}

      {layout === 'phone' && drawerOpen && (
        <Modal title="More" onClose={() => setDrawerOpen(false)} kind="sheet">
          <nav aria-label="More">
            <ul className="drawer__list">
              {[...TOOL_NAV, ...ACCOUNT_NAV].map((item) => (
                <li key={item.section}>{link(item, 'drawer__link')}</li>
              ))}
            </ul>
          </nav>
          <div className="drawer__footer">
            <InstallButton />
          </div>
        </Modal>
      )}

      {keys.helpOpen && <ShortcutsHelp onClose={keys.closeHelp} />}
    </div>
  );
}

function SidebarFooter({ shell }: { shell: ShellController }) {
  return (
    <div className="sidebar__footer">
      <InstallButton variant="ghost" />
      <button type="button" className="sidebar__profile" onClick={shell.openProfile}>
        <span className="avatar avatar--small" aria-hidden>
          {shell.profile?.initials ?? ''}
        </span>
        <span className="sidebar__profile-text">
          <span className="sidebar__profile-name">{shell.profile?.name ?? 'Profile'}</span>
          <span className="sidebar__profile-user">{shell.profile ? `@${shell.profile.username}` : ''}</span>
        </span>
      </button>
    </div>
  );
}

/**
 * After moving to another page, focus goes to the page's heading region (as a browser's own page
 * loads do), so screen readers start reading the new page and Tab starts from its top.
 */
function useFocusOnNavigation() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const main = document.getElementById('main');
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [pathname]);
}

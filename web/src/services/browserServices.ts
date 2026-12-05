import { type AppServices, createAppServices } from '../../../src/services/appServices';
import { PasswordHasher } from '../../../src/services/passwordHasher';
import { webCryptoPbkdf2 } from '../../../src/services/pbkdf2';
import { browserDatabase } from '../platform/browserDatabase';
import { BrowserNotifications } from '../platform/browserNotifications';
import { browserPlaidFetch } from '../platform/plaidFetch';
import { BrowserStatementSaver } from '../platform/browserStatementSaver';
import { BrowserVault } from '../platform/browserVault';

/**
 * The composition root for the web app: the same services as the phone and desktop apps, on the
 * browser's repositories. web/vite.config.ts uses this in place of src/services/deviceServices.ts,
 * so ServicesContext's `appServices()` builds these.
 *
 *  - database: SQLite (WebAssembly) saved in IndexedDB: everything works offline;
 *  - vault: Plaid tokens encrypted with a non-extractable WebCrypto key;
 *  - notifications: the browser's Notifications API;
 *  - statements: downloaded (CSV) or printed to PDF;
 *  - Plaid: through this site's /plaid route, with the last bank data kept for offline use;
 *  - passwords: PBKDF2 in WebCrypto (native speed).
 */
export const createDeviceServices = (): AppServices =>
  createAppServices({
    database: browserDatabase(),
    vault: new BrowserVault(),
    deviceNotifications: new BrowserNotifications(),
    statementSaver: new BrowserStatementSaver(),
    fetch: browserPlaidFetch,
    hasher: new PasswordHasher(undefined, webCryptoPbkdf2),
  });

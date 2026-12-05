// Answers the web app's Plaid requests in the browser with responses recorded from Plaid's
// sandbox (the same fixtures as the Jest tests: __tests__/fixtures/plaid_sandbox), so end-to-end
// tests can link a bank and see real-looking accounts and transactions without calling Plaid.
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const FIXTURES = path.resolve(import.meta.dirname, '../../__tests__/fixtures/plaid_sandbox');
const fixture = (name: string) => readFileSync(path.join(FIXTURES, `${name}.json`), 'utf8');

/**
 * Routes the app's Plaid requests to the recorded responses: those to <site>/plaid/... (the dev and
 * preview servers), or to [forwarder] (the GitHub Pages site's Plaid forwarder).
 */
export async function replayPlaid(page: Page, forwarder?: string) {
  let linked = 0;
  await page.route(forwarder ? `${forwarder.replace(/\/$/, '')}/**` : '**/plaid/**', async (route) => {
    const endpoint = forwarder ? new URL(route.request().url()).pathname : new URL(route.request().url()).pathname.replace(/^.*\/plaid/, '');
    const json = (body: string, status = 200) => route.fulfill({ status, contentType: 'application/json', body });
    switch (endpoint) {
      case '/sandbox/public_token/create':
        return json(JSON.stringify({ public_token: 'public-sandbox-e2e', request_id: 'e2e' }));
      case '/item/public_token/exchange':
        return json(JSON.stringify({ access_token: 'access-sandbox-e2e', item_id: `item-e2e-${++linked}`, request_id: 'e2e' }));
      case '/accounts/get':
      case '/accounts/balance/get':
        return json(fixture('accounts_balance_get'));
      case '/transactions/sync':
        return json(fixture('transactions_sync'));
      case '/transactions/recurring/get':
        return json(fixture('transactions_recurring_get'));
      case '/item/remove':
        return json(JSON.stringify({ request_id: 'e2e' }));
      default:
        return json(JSON.stringify({ error_code: 'NOT_FOUND' }), 404);
    }
  });
}

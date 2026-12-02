# Plaid forwarder (Cloudflare Worker)

GitHub Pages only serves files, and Plaid's API doesn't accept requests from web pages. So the web app on GitHub Pages sends its Plaid requests to this small Worker, which passes them to **Plaid's sandbox** and adds the headers browsers need.

- **It holds no secrets and stores nothing.** Each user's own sandbox keys travel with their requests, as they do from the phone app.
- **It only forwards what Pace needs:**
  - only to `sandbox.plaid.com`, never production;
  - only the seven endpoints Pace uses, by POST;
  - only small bodies;
  - only for the sites listed in `ALLOWED_ORIGINS` in `wrangler.toml`.

Cloudflare's free plan is enough (100,000 requests a day).

## Set it up (once)

1. **Cloudflare account.** Make a free account at https://dash.cloudflare.com/sign-up.
2. **Deploy the Worker** from the project folder:

   ```sh
   npx wrangler@latest login     # opens the browser to allow Wrangler on your account
   npm run plaid-proxy:deploy    # prints the Worker's address
   ```

   The address looks like `https://pace-plaid-proxy.<your-subdomain>.workers.dev`. The first deploy asks you to choose that subdomain.
3. **Point the GitHub Pages build at it.** In `web/.env.pages`, set:

   ```sh
   VITE_PLAID_PROXY=https://pace-plaid-proxy.<your-subdomain>.workers.dev
   ```

4. **Publish the site again:**

   ```sh
   npm run web:deploy:pages      # builds for GitHub Pages and pushes it to the gh-pages branch
   ```

The build adds the Worker's address to the page's Content Security Policy by itself.

## If the site moves

Add its origin (scheme and host only, such as `https://someone.github.io`) to `ALLOWED_ORIGINS` in `wrangler.toml`, then run `npm run plaid-proxy:deploy` again.

## Trying it locally

`npm run plaid-proxy:dev` runs the Worker at http://localhost:8787. Then build with `VITE_PLAID_PROXY=http://localhost:8787 npm run web:build:pages` and serve the build with `npm run web:preview:pages`. The local dev and preview addresses are already allowed.

## Tests

`web/__tests__/plaidProxy-test.ts` covers what the Worker forwards, its CORS headers, and everything it refuses.

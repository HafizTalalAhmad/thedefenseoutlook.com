# Editorial GitHub sign-in — activation guide

The public site remains on GitHub Pages. Do not add the domain to Cloudflare, change DNS, proxy visitor traffic, or choose a paid plan. Only the editor's authentication requests use a small Cloudflare Worker.

## Create a private GitHub App

1. In the repository owner's GitHub account, create a GitHub App named **The Defense Outlook Editorial Desk** (a unique name if necessary).
2. Use homepage `https://thedefenseoutlook.com/admin/` and callback URL exactly `https://thedefenseoutlook.com/admin/`. Disable webhooks. Keep user access token expiration enabled. Do not grant workflow, administration, or organization permissions.
3. Grant Repository Contents and Pull requests **Read and write** (Metadata Read is automatic). Choose installation only on the owner's account. Install it on **only** `HafizTalalAhmad/thedefenseoutlook.com`.
4. Note the app's Client ID and installation ID (the number in the installation settings URL). Generate a client secret. Enter it directly into the Cloudflare Dashboard, not into source code, chat or a local file.
5. Existing staff must have Write access to the repository; do not make them administrators.

## Create the authentication Worker

Use Cloudflare Workers' free tier and create a Worker called `tdo-editorial-auth`. Deploy the contents of `worker.mjs` (or deploy via Wrangler from this folder). No domain or DNS changes are required. Configure these Worker variables:

- `GITHUB_CLIENT_ID` — GitHub App Client ID
- `GITHUB_INSTALLATION_ID` — installation ID
- `GITHUB_CLIENT_SECRET` — use an encrypted **Secret** binding (not plaintext variable)

Check the Worker's exact `https://...workers.dev/health` URL returns `{"ready":true}`. Do not expose the client secret in any deployment settings that are committed to GitHub.

## Activate the editor

Set `window.TDO_AUTH_ENDPOINT` in `admin/auth-config.js` to the exact HTTPS Worker origin, without a trailing slash. Add the **same exact origin** to the `connect-src` directive of the CSP in `admin/index.html`. Submit those changes by pull request under the existing owner approval rules. The editor's OAuth button is disabled until the endpoint is configured; the existing token fallback remains available.

After merging and successful GitHub Pages deployment, open the live desk, sign in as a repository collaborator, and confirm the account name is displayed. Test authorization with a non-collaborator account if available; sign-in should deny access. Verify a staff-submitted real article PR requires owner approval before publishing. Do not publish synthetic test articles.

## Security

GitHub handles user authentication; the Worker exchanges one-time authorization codes for user access tokens using PKCE. The browser verifies the state and removes callback parameters immediately. The Worker checks the specific app installation and repository Write access before returning a short-lived, repository-limited user access token. The browser retains it only in memory (never local/session storage). The temporary PKCE request is stored in session storage for the redirect, and consumed once. The Worker does not return or store refresh tokens. Expired sessions prompt another GitHub sign-in; no personal access token generation is required. Users may disconnect, or revoke the GitHub App's authorization in GitHub settings. Drafts remain local to the browser. No editorial content flows through Cloudflare.

# Tailnet Flow

A SvelteKit dashboard that visualizes Tailscale devices and the ACL rules and tags that connect them. OAuth credentials and Tailscale API requests stay on the server. Production access is protected by a Tailscale PAM HTTP service.

## Configure

1. Create a read-only OAuth client in the Tailscale admin console with device-read and policy-read permissions.
2. Copy `.env.example` to `.env` and set the variables:
   - `TAILSCALE_OAUTH_CLIENT_ID` and `TAILSCALE_OAUTH_CLIENT_SECRET` are the OAuth client credentials.
   - The app uses the default tailnet associated with the OAuth client; it does not enumerate organization tailnets.
   - `TAILSCALE_OAUTH_SCOPES` optionally overrides the requested scopes. The default is `devices:core:read policy_file:read`.
   - `TAILSCALE_DEBUG=true` enables server-side request timing/status and sanitized result-summary logs. Tokens, credentials, device data, and policy contents are never logged.
3. Configure a Tailscale PAM HTTP service to proxy to the running app and grant access through PAM. The app relies on that gateway for production authentication; keep the origin private and ensure it cannot be reached directly around the PAM service.

In development, authentication is bypassed for loopback connections only. The development server should not be exposed on a network interface.

Install dependencies and run the app with Node.js 22 or later:

```sh
npm install
npm run dev
```

Run the graph mapping tests and Svelte/TypeScript checks with:

```sh
npm test
npm run check
```

`npm run build` creates the production build. Configure a deployment adapter and environment variables for your hosting platform.

The diagram puts every device on both sides, with matching policy rules in the center. Tags used by rules and their configured owners are shown with each rule. Lines indicate selectors matched by policy; green lines are allowed and red lines are denied. This is a policy visualization, not a report of current network connections.

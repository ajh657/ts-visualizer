import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	APP_USERNAME: { schema: (value) => value },
	APP_PASSWORD: { schema: (value) => value },
	TAILSCALE_OAUTH_CLIENT_ID: { schema: (value) => value },
	TAILSCALE_OAUTH_CLIENT_SECRET: { schema: (value) => value },
	TAILSCALE_TAILNETS: { schema: (value) => value },
	TAILSCALE_OAUTH_SCOPES: { schema: (value) => value },
	TAILSCALE_DEBUG: { schema: (value) => value === 'true' }
});

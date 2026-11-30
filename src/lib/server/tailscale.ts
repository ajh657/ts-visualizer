import {
	TAILSCALE_OAUTH_CLIENT_ID,
	TAILSCALE_OAUTH_CLIENT_SECRET,
	TAILSCALE_OAUTH_SCOPES,
	TAILSCALE_TAILNETS,
	TAILSCALE_DEBUG
} from '$app/env/private';
import type { Tailnet } from '#lib/visualization';
import { logTailscaleRequest } from '#lib/server/tailscale-logging';

const API_BASE = 'https://api.tailscale.com/api/v2';
const DEFAULT_SCOPES = 'devices:core:read policy_file:read';

type CachedToken = { value: string; expiresAt: number };
let cachedToken: CachedToken | undefined;

async function getAccessToken(): Promise<string> {
	const clientId = TAILSCALE_OAUTH_CLIENT_ID;
	const clientSecret = TAILSCALE_OAUTH_CLIENT_SECRET;
	if (!clientId || !clientSecret) {
		throw new Error('Set TAILSCALE_OAUTH_CLIENT_ID and TAILSCALE_OAUTH_CLIENT_SECRET to connect.');
	}
	if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.value;

	const endpoint = '/oauth/token';
	const startedAt = performance.now();
	try {
		const response = await fetch(`${API_BASE}${endpoint}`, {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				client_id: clientId,
				client_secret: clientSecret,
				grant_type: 'client_credentials',
				scope: TAILSCALE_OAUTH_SCOPES || DEFAULT_SCOPES
			}),
			signal: AbortSignal.timeout(15_000)
		});
		if (!response.ok) {
			logTailscaleRequest(TAILSCALE_DEBUG, {
				method: 'POST',
				endpoint,
				status: response.status,
				durationMs: performance.now() - startedAt
			});
			throw new Error(`Tailscale OAuth returned HTTP ${response.status}.`);
		}

		const payload = (await response.json()) as { access_token?: string; expires_in?: number };
		logTailscaleRequest(TAILSCALE_DEBUG, {
			method: 'POST',
			endpoint,
			status: response.status,
			durationMs: performance.now() - startedAt,
			result: { accessTokenReceived: Boolean(payload.access_token) }
		});
		if (!payload.access_token) throw new Error('Tailscale OAuth did not return an access token.');
		cachedToken = {
			value: payload.access_token,
			expiresAt: Date.now() + Math.max(payload.expires_in ?? 3600, 60) * 1000
		};
		return cachedToken.value;
	} catch (error) {
		if (!(error instanceof Error) || !error.message.startsWith('Tailscale OAuth returned HTTP ')) {
			logTailscaleRequest(TAILSCALE_DEBUG, {
				method: 'POST',
				endpoint,
				status: 'error',
				durationMs: performance.now() - startedAt
			});
		}
		throw error;
	}
}

async function getJson<T>(path: string, token: string): Promise<T> {
	const startedAt = performance.now();
	try {
		const response = await fetch(`${API_BASE}${path}`, {
			headers: { authorization: 'Bearer ' + token },
			signal: AbortSignal.timeout(15_000)
		});
		if (!response.ok) {
			logTailscaleRequest(TAILSCALE_DEBUG, {
				method: 'GET',
				endpoint: path,
				status: response.status,
				durationMs: performance.now() - startedAt
			});
			throw new Error(`Tailscale API returned HTTP ${response.status} for ${path}.`);
		}
		const result = (await response.json()) as T;
		logTailscaleRequest(TAILSCALE_DEBUG, {
			method: 'GET',
			endpoint: path,
			status: response.status,
			durationMs: performance.now() - startedAt,
			result
		});
		return result;
	} catch (error) {
		if (!(error instanceof Error) || !error.message.startsWith('Tailscale API returned HTTP ')) {
			logTailscaleRequest(TAILSCALE_DEBUG, {
				method: 'GET',
				endpoint: path,
				status: 'error',
				durationMs: performance.now() - startedAt
			});
		}
		throw error;
	}
}

type TailnetResponse = string[] | { tailnets?: Array<string | { name?: string; displayName?: string }> };
type DeviceResponse = { devices?: Tailnet['devices'] } | Tailnet['devices'];

export async function getTailnets(): Promise<Tailnet[]> {
	const token = await getAccessToken();
	const configuredNames = TAILSCALE_TAILNETS?.split(',').map((name) => name.trim()).filter(Boolean);
	const response = configuredNames?.length
		? configuredNames
		: await getJson<TailnetResponse>('/tailnets', token).then((result) =>
				Array.isArray(result) ? result : (result.tailnets ?? [])
			);
	const names = response
		.map((item) => (typeof item === 'string' ? { name: item } : item))
		.filter((item): item is { name: string; displayName?: string } => Boolean(item.name));

	return Promise.all(
		names
			.map(async ({ name, displayName }) => {
				const pathName = encodeURIComponent(name);
				const [deviceResponse, policy] = await Promise.all([
					getJson<DeviceResponse>(`/tailnet/${pathName}/devices`, token),
					getJson<Tailnet['policy']>(`/tailnet/${pathName}/acl`, token)
				]);
				const devices = Array.isArray(deviceResponse) ? deviceResponse : (deviceResponse.devices ?? []);
				return { name, displayName, devices, policy };
			})
	);
}

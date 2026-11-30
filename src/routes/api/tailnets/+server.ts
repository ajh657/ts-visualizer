import { json } from '@sveltejs/kit';
import { getTailnets } from '#lib/server/tailscale';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	try {
		return json(await getTailnets(), { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Unable to load Tailscale data.';
		return json({ error: message }, { status: 503, headers: { 'cache-control': 'no-store' } });
	}
};

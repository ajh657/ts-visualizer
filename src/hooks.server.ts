import type { Handle } from '@sveltejs/kit/hooks';
import { APP_PASSWORD, APP_USERNAME } from '$app/env/private';

export const handle: Handle = async ({ event, resolve }) => {
	const username = APP_USERNAME;
	const password = APP_PASSWORD;
	if (!username || !password) {
		return new Response('Set APP_USERNAME and APP_PASSWORD before exposing this dashboard.', {
			status: 503,
			headers: { 'cache-control': 'no-store' }
		});
	}

	const authorization = event.request.headers.get('authorization') ?? '';
	const encoded = authorization.startsWith('Basic ') ? authorization.slice(6) : '';
	let supplied = '';
	try {
		const binary = atob(encoded);
		supplied = new TextDecoder().decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
	} catch {
		supplied = '';
	}

	if (supplied !== `${username}:${password}`) {
		return new Response('Authentication required.', {
			status: 401,
			headers: {
				'www-authenticate': 'Basic realm="Tailnet visualizer", charset="UTF-8"',
				'cache-control': 'no-store'
			}
		});
	}

	return resolve(event);
};

import type { Handle } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';

export const handle: Handle = async ({ event, resolve }) => {
	if (!dev) {
		return resolve(event);
	}

	const clientAddress = event.getClientAddress();
	const isLoopback =
		clientAddress === '::1' ||
		clientAddress === '127.0.0.1' ||
		clientAddress.startsWith('127.') ||
		clientAddress === '::ffff:127.0.0.1' ||
		clientAddress.startsWith('::ffff:127.');

	if (!isLoopback) {
		return new Response('Development access is limited to localhost.', {
			status: 403,
			headers: { 'cache-control': 'no-store' }
		});
	}

	return resolve(event);
};

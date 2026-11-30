import assert from 'node:assert/strict';
import test from 'node:test';
import {
	logTailscaleRequest,
	sanitizeEndpoint,
	summarizeResult
} from '../src/lib/server/tailscale-logging.ts';
import { tailscaleApiHeaders } from '../src/lib/server/tailscale-api.ts';

test('requests JSON from the Tailscale API', () => {
	const headers = tailscaleApiHeaders('access-token');
	assert.equal(headers.accept, 'application/json');
	assert.equal(headers.authorization, ['Bearer', 'access-token'].join(' '));
});

test('redacts tailnet names from request endpoints', () => {
	assert.equal(
		sanitizeEndpoint('/tailnet/example.com/devices?debug=true'),
		'/tailnet/[redacted]/devices?debug=true'
	);
});

test('summarizes result structure without exposing response values', () => {
	const summary = summarizeResult({
		devices: [{ name: 'private-host', addresses: ['100.64.0.1'] }],
		acls: [{ src: ['private-user'], dst: ['tag:private'] }],
		access_token: 'secret-token'
	});

	assert.deepEqual(summary, { type: 'object', fields: 3, devicesCount: 1, aclsCount: 1 });
	assert.equal(JSON.stringify(summary).includes('secret-token'), false);
	assert.equal(JSON.stringify(summary).includes('private-host'), false);
});

test('logs request metadata and safe result summaries only when enabled', () => {
	const calls = [];
	const originalDebug = console.debug;
	console.debug = (...args) => calls.push(args);
	try {
		logTailscaleRequest(false, {
			method: 'GET',
			endpoint: '/tailnet/private.example/devices',
			status: 200,
			durationMs: 8,
			result: { devices: [{ name: 'private-host' }] }
		});
		logTailscaleRequest(true, {
			method: 'GET',
			endpoint: '/tailnet/private.example/devices',
			status: 200,
			durationMs: 8.4,
			result: { devices: [{ name: 'private-host' }] }
		});
	} finally {
		console.debug = originalDebug;
	}

	assert.equal(calls.length, 1);
	assert.deepEqual(calls[0][1], {
		method: 'GET',
		endpoint: '/tailnet/[redacted]/devices',
		status: 200,
		durationMs: 8,
		result: { type: 'object', fields: 1, devicesCount: 1 }
	});
});

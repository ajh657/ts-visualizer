import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFlowGraph } from '../src/lib/visualization.ts';
import { DEFAULT_TAILNET, defaultTailnetPath } from '../src/lib/server/tailnet-paths.ts';

test('uses only the Tailscale default tailnet device and ACL endpoints', () => {
	assert.equal(DEFAULT_TAILNET, '-');
	assert.deepEqual(
		[defaultTailnetPath('devices'), defaultTailnetPath('acl')],
		['/tailnet/-/devices', '/tailnet/-/acl']
	);
});

test('builds a device-to-policy-to-device graph and includes policy tags', () => {
	const tailnet = {
		name: 'example.com',
		devices: [
			{ id: 'laptop', name: 'laptop', tags: ['tag:engineering'] },
			{ id: 'server', name: 'server', tags: ['tag:production'] }
		],
		policy: {
			acls: [{ action: 'accept', src: ['tag:engineering'], dst: ['tag:production:443'] }]
		}
	};

	const { nodes, edges } = buildFlowGraph(tailnet);
	assert.deepEqual(
		edges.map(({ source, target }) => [source, target]),
		[
			['source:laptop', 'rule:0'],
			['rule:0', 'target:server']
		]
	);
	assert.ok(edges.every(({ style }) => style.includes('#5a82de')));
	assert.match(nodes.find(({ id }) => id === 'rule:0')?.data.label ?? '', /Tags: tag:engineering, tag:production/);
});

test('keeps unmatched devices visible and supports grant policies', () => {
	const { nodes, edges } = buildFlowGraph({
		name: 'example.com',
		devices: [{ id: 'offline', hostname: 'offline.example.com' }],
		policy: { grants: [{ src: ['*'], dst: ['offline.example.com'] }] }
	});

	assert.equal(nodes.filter(({ data }) => data.kind === 'device').length, 2);
	assert.equal(edges.length, 2);
});

test('matches IPv4 CIDR selectors and marks denied rules', () => {
	const { edges } = buildFlowGraph({
		name: 'example.com',
		devices: [{ id: 'database', addresses: ['100.64.1.25'] }],
		policy: { acls: [{ action: 'drop', src: ['*'], dst: ['100.64.1.0/24'] }] }
	});

	assert.equal(edges.length, 2);
	assert.ok(
		edges.every(
			({ style, animated }) =>
				style.includes('#afacab') && style.includes('stroke-dasharray: 4 4') && !animated
		)
	);
});

test('matches IPv6 CIDRs, member selectors, and both ACL and grant policies', () => {
	const { nodes, edges } = buildFlowGraph({
		name: 'example.com',
		devices: [
			{ id: 'laptop', user: { loginName: 'alice@example.com' } },
			{ id: 'server', user: { loginName: 'bob@example.com' }, addresses: ['fd7a:115c:a1e0::5'] },
			{ id: 'tagged', addresses: ['fd7a:115c:a1e0::6'] }
		],
		policy: {
			acls: [{ src: ['autogroup:member'], dst: ['fd7a:115c:a1e0::/64'] }],
			grants: [{ src: ['*'], dst: ['server'] }]
		}
	});

	assert.equal(nodes.filter(({ data }) => data.kind === 'rule').length, 2);
	assert.ok(edges.some(({ source, target }) => source === 'source:laptop' && target === 'rule:0'));
	assert.ok(edges.some(({ source, target }) => source === 'rule:0' && target === 'target:server'));
	assert.ok(!edges.some(({ source, target }) => source === 'source:tagged' && target === 'rule:0'));
	assert.ok(edges.some(({ source, target }) => source === 'source:tagged' && target === 'rule:1'));
});

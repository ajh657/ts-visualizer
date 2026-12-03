import type { Edge, Node } from '@xyflow/svelte';

export type TailnetDevice = {
	id?: string;
	name?: string;
	hostname?: string;
	user?: string | { loginName?: string; id?: string };
	addresses?: string[];
	tags?: string[];
};

export type ACLRule = {
	action?: string;
	proto?: string;
	src?: string[];
	dst?: string[];
};

export type Tailnet = {
	name: string;
	displayName?: string;
	devices: TailnetDevice[];
	policy: {
		acls?: ACLRule[];
		grants?: ACLRule[];
		groups?: Record<string, string[]>;
		tagOwners?: Record<string, string[]>;
	};
};

export type FlowNode = Node<{ label: string; kind: 'device' | 'rule' }>;

function deviceLabel(device: TailnetDevice): string {
	return device.name ?? device.hostname ?? device.id ?? 'Unknown device';
}

function deviceMatches(selector: string, device: TailnetDevice, policy: Tailnet['policy']): boolean {
	if (selector === '*') return true;

	const owner = typeof device.user === 'string' ? device.user : device.user?.loginName;
	if (selector.startsWith('group:')) {
		return policy.groups?.[selector]?.some((member) => member === owner) ?? false;
	}

	if (selector.startsWith('tag:')) {
		const tag = selector.split(':')[1];
		return device.tags?.some((assigned) => assigned === `tag:${tag}` || assigned === tag) ?? false;
	}

	if (selector === 'autogroup:member' || selector === 'autogroup:members') return Boolean(owner);
	if (selector.includes('*')) {
		const pattern = new RegExp(`^${selector.split('*').map(escapeRegExp).join('.*')}$`, 'i');
		return [device.name, device.hostname, ...(device.addresses ?? [])].some(
			(value) => value !== undefined && pattern.test(value)
		);
	}

	const [network, prefix] = selector.split('/');
	if (prefix !== undefined) {
		const maskBits = Number(prefix);
		const networkValue = ipv4Value(network);
		if (networkValue !== undefined && Number.isInteger(maskBits) && maskBits >= 0 && maskBits <= 32) {
			const mask = maskBits === 0 ? 0 : (0xffffffff << (32 - maskBits)) >>> 0;
			return (
				device.addresses?.some((address) => {
					const addressValue = ipv4Value(address);
					return addressValue !== undefined && (addressValue & mask) === (networkValue & mask);
				}) ?? false
			);
		}
		const networkValue6 = ipv6Value(network);
		if (networkValue6 !== undefined && Number.isInteger(maskBits) && maskBits >= 0 && maskBits <= 128) {
			const shift = BigInt(128 - maskBits);
			return (
				device.addresses?.some((address) => {
					const addressValue = ipv6Value(address);
					return (
						addressValue !== undefined &&
						(addressValue >> shift) === (networkValue6 >> shift)
					);
				}) ?? false
			);
		}
	}

	const addressOrHost = selector.startsWith('[')
		? selector.slice(1, selector.indexOf(']'))
		: network.split(':').length === 2
			? network.replace(/:\d+(?:-\d+)?$/, '')
			: network;
	return (
		addressOrHost.toLowerCase() === device.name?.toLowerCase() ||
		addressOrHost.toLowerCase() === device.hostname?.toLowerCase() ||
		(device.addresses?.some(
			(address) =>
				address === addressOrHost ||
				(ipv6Value(address) !== undefined &&
					ipv6Value(address) === ipv6Value(addressOrHost))
		) ?? false)
	);
}

function ipv6Value(address: string): bigint | undefined {
	const normalized = address.toLowerCase().replace(/^\[|\]$/g, '');
	if (!normalized.includes(':')) return undefined;
	let value = normalized;
	if (value.includes('.')) {
		const lastColon = value.lastIndexOf(':');
		const ipv4 = ipv4Value(value.slice(lastColon + 1));
		if (ipv4 === undefined) return undefined;
		value = `${value.slice(0, lastColon)}:${(ipv4 >>> 16).toString(16)}:${(ipv4 & 0xffff).toString(16)}`;
	}

	const halves = value.split('::');
	if (halves.length > 2) return undefined;
	const left = halves[0] ? halves[0].split(':') : [];
	const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
	if (halves.length === 1 && left.length !== 8) return undefined;
	const missing = 8 - left.length - right.length;
	if (missing < 0 || (halves.length === 2 && missing < 1)) return undefined;
	const groups = [...left, ...Array(missing).fill('0'), ...right];
	if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return undefined;
	return groups.reduce((result, group) => (result << 16n) | BigInt(`0x${group}`), 0n);
}

function ipv4Value(address: string): number | undefined {
	const parts = address.split('.');
	if (
		parts.length !== 4 ||
		parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)
	) {
		return undefined;
	}
	return parts.reduce((value, part) => ((value << 8) | Number(part)) >>> 0, 0);
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function selectors(rule: ACLRule, direction: 'src' | 'dst'): string[] {
	const values = direction === 'src' ? rule.src : rule.dst;
	return values ?? [];
}

export function buildFlowGraph(tailnet: Tailnet): { nodes: FlowNode[]; edges: Edge[] } {
	const devices = tailnet.devices ?? [];
	const rules = [...(tailnet.policy.acls ?? []), ...(tailnet.policy.grants ?? [])];
	const nodes: FlowNode[] = [];
	const edges: Edge[] = [];

	devices.forEach((device, index) => {
		const label = deviceLabel(device);
		const id = device.id ?? label;
		const position = { y: 80 + index * 100 };
		nodes.push({
			id: `source:${id}`,
			type: 'input',
			position: { x: 40, ...position },
			sourcePosition: 'right' as FlowNode['sourcePosition'],
			data: { label, kind: 'device' },
			style: 'width: 200px'
		});
		nodes.push({
			id: `target:${id}`,
			type: 'output',
			position: { x: 900, ...position },
			targetPosition: 'left' as FlowNode['targetPosition'],
			data: { label, kind: 'device' },
			style: 'width: 200px'
		});
	});

	rules.forEach((rule, index) => {
		const ruleId = `rule:${index}`;
		const sources = selectors(rule, 'src');
		const destinations = selectors(rule, 'dst');
		const tags = [...new Set([...sources, ...destinations].filter((value) => value.startsWith('tag:')))];
		const tagDetails = tags.map((tag) => {
			const owners = tailnet.policy.tagOwners?.[tag];
			return owners?.length ? `${tag} · owned by ${owners.join(', ')}` : tag;
		});
		const label = [
			`${rule.action ?? 'accept'}${rule.proto ? ` · ${rule.proto}` : ''}`,
			`${sources.join(', ') || 'No sources'} → ${destinations.join(', ') || 'No destinations'}`,
			tagDetails.length ? `Tags: ${tagDetails.join(', ')}` : ''
		]
			.filter(Boolean)
			.join('\n');

		nodes.push({
			id: ruleId,
			position: { x: 450, y: 70 + index * 150 },
			sourcePosition: 'right' as FlowNode['sourcePosition'],
			targetPosition: 'left' as FlowNode['targetPosition'],
			data: { label, kind: 'rule' },
			style: 'width: 340px'
		});

		devices.forEach((device) => {
			if (sources.some((selector) => deviceMatches(selector, device, tailnet.policy))) {
				const allowed = rule.action !== 'drop' && rule.action !== 'deny';
				edges.push({
					id: `${ruleId}:source:${device.id ?? deviceLabel(device)}`,
					source: `source:${device.id ?? deviceLabel(device)}`,
					target: ruleId,
					animated: allowed,
					style: allowed
						? 'stroke: #5a82de'
						: 'stroke: #afacab; stroke-dasharray: 4 4'
				});
			}
			if (destinations.some((selector) => deviceMatches(selector, device, tailnet.policy))) {
				const allowed = rule.action !== 'drop' && rule.action !== 'deny';
				edges.push({
					id: `${ruleId}:target:${device.id ?? deviceLabel(device)}`,
					source: ruleId,
					target: `target:${device.id ?? deviceLabel(device)}`,
					animated: allowed,
					style: allowed
						? 'stroke: #5a82de'
						: 'stroke: #afacab; stroke-dasharray: 4 4'
				});
			}
		});
	});

	return { nodes, edges };
}

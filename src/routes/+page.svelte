<script lang="ts">
	import { onMount } from 'svelte';
	import { Background, SvelteFlow, type Edge } from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';
	import { buildFlowGraph, type FlowNode, type Tailnet } from '#lib/visualization';

	let tailnet = $state<Tailnet | null>(null);
	let loading = $state(true);
	let error = $state('');
	let nodes = $state<FlowNode[]>([]);
	let edges = $state<Edge[]>([]);

	onMount(async () => {
		try {
			const response = await fetch('/api/tailnet');
			const result = await response.json();
			if (!response.ok) throw new Error(result.error ?? 'Unable to load the default tailnet.');
			tailnet = result;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Unable to load the default tailnet.';
		} finally {
			loading = false;
		}
	});

	$effect(() => {
		if (!tailnet) {
			nodes = [];
			edges = [];
			return;
		}
		({ nodes, edges } = buildFlowGraph(tailnet));
	});
</script>

<svelte:head>
	<title>Tailnet Flow</title>
	<meta
		name="description"
		content="Visualize Tailscale devices, access policy, and tags in your default tailnet."
	/>
</svelte:head>

<main>
	<header>
		<div class="brand-lockup">
			<svg class="brand-mark" viewBox="0 0 36 36" aria-hidden="true">
				<circle cx="6" cy="6" r="3" />
				<circle cx="18" cy="6" r="3" />
				<circle cx="30" cy="6" r="3" />
				<circle cx="6" cy="18" r="3" />
				<circle cx="18" cy="18" r="3" />
				<circle cx="30" cy="18" r="3" />
				<circle cx="6" cy="30" r="3" />
				<circle cx="18" cy="30" r="3" />
				<circle cx="30" cy="30" r="3" />
			</svg>
			<span>Tailscale</span>
		</div>
		<div class="heading">
			<p class="eyebrow">NETWORK OVERVIEW</p>
			<h1>Tailnet Flow</h1>
			<p class="subtitle">See how devices connect through your access policy.</p>
		</div>
		{#if tailnet}
			<div class="tailnet-badge">{tailnet.displayName ?? 'Default tailnet'}</div>
		{/if}
	</header>

	<section class="legend" aria-label="Flow diagram legend">
		<div><span class="legend-dot device-dot"></span> Devices</div>
		<div><span class="legend-dot policy-dot"></span> ACL rules &amp; tags</div>
		<div class="direction"><span></span> Allowed access</div>
		<div class="blocked"><span></span> Denied policy</div>
	</section>

	{#if loading}
		<div class="status-card" role="status">Connecting to Tailscale…</div>
	{:else if error}
		<div class="status-card error" role="alert">
			<strong>Couldn’t load the default tailnet</strong>
			<p>{error}</p>
			<p>Check your app credentials and Tailscale OAuth client configuration.</p>
		</div>
	{:else if !tailnet}
		<div class="status-card">The default tailnet could not be loaded.</div>
	{:else}
		<div class="column-labels" aria-hidden="true">
			<span>DEVICES</span>
			<span>ACCESS POLICY &amp; TAGS</span>
			<span>DEVICES</span>
		</div>
		<div class="flow-shell">
			<SvelteFlow {nodes} {edges} fitView minZoom={0.25} maxZoom={1.5} nodesDraggable={false} nodesConnectable={false}>
				<Background patternColor="#DAD6D5" gap={20} />
			</SvelteFlow>
			{#if tailnet.devices.length === 0}
				<div class="empty-overlay">No devices found in this tailnet.</div>
			{/if}
		</div>
		<p class="flow-note">
			Connections represent policy selectors, not live connection status. Each machine appears on
			both sides so allowed source-to-destination paths are easy to trace.
		</p>
	{/if}
</main>

<style>
	:global(:root) {
		--gray-900: #1f1e1e;
		--gray-600: #444342;
		--gray-500: #706e6d;
		--gray-400: #afacab;
		--gray-300: #dad6d5;
		--gray-200: #eeebea;
		--gray-0: #faf9f8;
		--blue-400: #5a82de;
	}

	:global(*) {
		box-sizing: border-box;
	}

	:global(body) {
		margin: 0;
		background: var(--gray-0);
		color: var(--gray-900);
		font-family:
			Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
	}

	main {
		width: min(1440px, calc(100% - 64px));
		margin: 0 auto;
		padding: 42px 0 56px;
	}

	header {
		display: flex;
		align-items: center;
		gap: 24px;
		min-height: 88px;
	}

	.brand-lockup {
		display: grid;
		grid-template-columns: 36px auto;
		align-items: center;
		gap: 10px;
		color: var(--gray-900);
		font-size: 16px;
		font-weight: 500;
		letter-spacing: -0.02em;
	}

	.brand-mark {
		width: 36px;
		height: 36px;
		fill: var(--blue-400);
	}

	.heading {
		flex: 1;
	}

	.eyebrow,
	.column-labels {
		color: var(--gray-500);
		font-size: 10px;
		font-weight: 500;
		letter-spacing: 0.16em;
	}

	.eyebrow {
		margin: 0 0 4px;
	}

	h1 {
		margin: 0;
		font-size: 25px;
		font-weight: 500;
		letter-spacing: -0.035em;
	}

	.subtitle {
		margin: 4px 0 0;
		color: var(--gray-600);
		font-size: 13px;
	}

	.tailnet-badge {
		padding: 8px 10px;
		border: 1px solid var(--gray-300);
		border-radius: 6px;
		background: var(--gray-200);
		color: var(--gray-600);
		font-size: 12px;
	}

	.legend {
		display: flex;
		align-items: center;
		gap: 24px;
		margin: 32px 0 14px;
		padding: 12px 0;
		border-bottom: 1px solid var(--gray-300);
		color: var(--gray-600);
		font-size: 12px;
	}

	.legend > div {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.legend-dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
	}

	.device-dot {
		background: var(--gray-900);
	}

	.policy-dot {
		background: var(--gray-400);
	}

	.direction {
		margin-left: auto;
		color: var(--blue-400);
	}

	.direction span {
		width: 24px;
		border-top: 2px solid var(--blue-400);
	}

	.blocked {
		color: var(--gray-500);
	}

	.blocked span {
		width: 24px;
		border-top: 2px dashed var(--gray-400);
	}

	.column-labels {
		display: grid;
		grid-template-columns: 1fr 1fr 1fr;
		padding: 14px 0;
		text-align: center;
	}

	.flow-shell {
		position: relative;
		height: min(68vh, 700px);
		min-height: 440px;
		overflow: hidden;
		border: 1px solid var(--gray-300);
		border-radius: 8px;
		background: var(--gray-0);
	}

	:global(.svelte-flow__node) {
		white-space: pre-line;
		border: 1px solid var(--gray-300);
		border-radius: 6px;
		background: var(--gray-0);
		color: var(--gray-900);
		font-size: 12px;
		box-shadow: 0 2px 8px #1f1e1e12;
	}

	:global(.svelte-flow__node-input),
	:global(.svelte-flow__node-output) {
		border-color: var(--gray-300);
		background: var(--gray-0);
	}

	:global(.svelte-flow__node-default) {
		border-color: var(--gray-400);
		background: var(--gray-200);
		color: var(--gray-900);
	}

	:global(.svelte-flow__edge-path) {
		stroke-width: 1.8;
	}

	.status-card {
		margin-top: 34px;
		padding: 32px;
		border: 1px solid var(--gray-300);
		border-radius: 8px;
		background: var(--gray-0);
		color: var(--gray-600);
		text-align: center;
	}

	.status-card.error {
		color: var(--gray-900);
	}

	.status-card p {
		margin: 10px 0 0;
	}

	.empty-overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--gray-500);
		pointer-events: none;
	}

	.flow-note {
		margin: 13px 0 0;
		color: var(--gray-500);
		font-size: 11px;
		text-align: center;
	}

	@media (max-width: 720px) {
		main {
			width: calc(100% - 28px);
			padding-top: 24px;
		}

		header {
			flex-wrap: wrap;
			gap: 14px;
		}

		.tailnet-badge {
			margin-left: 46px;
		}

		.legend {
			flex-wrap: wrap;
			gap: 12px 18px;
		}

		.direction {
			margin-left: 0;
		}

		.column-labels {
			font-size: 8px;
		}

		.flow-shell {
			height: 65vh;
			min-height: 380px;
		}
	}
</style>

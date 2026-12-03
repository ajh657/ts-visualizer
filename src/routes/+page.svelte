<script lang="ts">
	import { onMount } from 'svelte';
	import { Background, SvelteFlow, type Edge } from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';
	import './page.css';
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

<main class="tailnet-flow">
	<header>
		<img class="brand-mark" src="/Tailscale_logo_blk_rgb.svg" alt="Tailscale" />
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

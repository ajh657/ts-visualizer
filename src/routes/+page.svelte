<script lang="ts">
	import { onMount } from 'svelte';
	import { Background, Controls, MiniMap, SvelteFlow, type Edge } from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';
	import { buildFlowGraph, type FlowNode, type Tailnet } from '#lib/visualization';

	let tailnets = $state<Tailnet[]>([]);
	let selectedName = $state('');
	let loading = $state(true);
	let error = $state('');
	let nodes = $state<FlowNode[]>([]);
	let edges = $state<Edge[]>([]);

	const selectedTailnet = $derived(tailnets.find(({ name }) => name === selectedName));

	onMount(async () => {
		try {
			const response = await fetch('/api/tailnets');
			const result = await response.json();
			if (!response.ok) throw new Error(result.error ?? 'Unable to load tailnets.');
			tailnets = result;
			selectedName = tailnets[0]?.name ?? '';
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Unable to load tailnets.';
		} finally {
			loading = false;
		}
	});

	$effect(() => {
		if (!selectedTailnet) {
			nodes = [];
			edges = [];
			return;
		}
		({ nodes, edges } = buildFlowGraph(selectedTailnet));
	});
</script>

<svelte:head>
	<title>Tailnet Flow</title>
	<meta
		name="description"
		content="Visualize Tailscale devices, access policy, and tags across your tailnets."
	/>
</svelte:head>

<main>
	<header>
		<div class="brand-mark" aria-hidden="true">T</div>
		<div class="heading">
			<p class="eyebrow">NETWORK OVERVIEW</p>
			<h1>Tailnet Flow</h1>
			<p class="subtitle">See how devices connect through your access policy.</p>
		</div>
		{#if tailnets.length > 1}
			<label>
				<span>Tailnet</span>
				<select bind:value={selectedName} aria-label="Select tailnet">
					{#each tailnets as tailnet (tailnet.name)}
						<option value={tailnet.name}>{tailnet.displayName ?? tailnet.name}</option>
					{/each}
				</select>
			</label>
		{:else if selectedTailnet}
			<div class="tailnet-badge">{selectedTailnet.displayName ?? selectedTailnet.name}</div>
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
			<strong>Couldn’t load your tailnets</strong>
			<p>{error}</p>
			<p>Check your app credentials and Tailscale OAuth client configuration.</p>
		</div>
	{:else if !selectedTailnet}
		<div class="status-card">No accessible tailnets were found for this OAuth client.</div>
	{:else}
		<div class="column-labels" aria-hidden="true">
			<span>DEVICES</span>
			<span>ACCESS POLICY &amp; TAGS</span>
			<span>DEVICES</span>
		</div>
		<div class="flow-shell">
			<SvelteFlow {nodes} {edges} fitView minZoom={0.25} maxZoom={1.5}>
				<Background patternColor="#20314b" gap={20} />
				<MiniMap pannable zoomable />
				<Controls />
			</SvelteFlow>
			{#if selectedTailnet.devices.length === 0}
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
	:global(*) {
		box-sizing: border-box;
	}

	:global(body) {
		margin: 0;
		background: #0b1220;
		color: #e7eefb;
		font-family:
			Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
	}

	main {
		width: min(1440px, calc(100% - 64px));
		margin: 0 auto;
		padding: 42px 0 56px;
	}

	header {
		display: flex;
		align-items: center;
		gap: 18px;
		min-height: 76px;
	}

	.brand-mark {
		display: grid;
		width: 48px;
		height: 48px;
		place-items: center;
		border: 1px solid #295b96;
		border-radius: 14px;
		background: linear-gradient(145deg, #173b63, #12223a);
		color: #7bc5ff;
		font-size: 24px;
		font-weight: 800;
	}

	.heading {
		flex: 1;
	}

	.eyebrow,
	.column-labels {
		color: #7990ad;
		font-size: 10px;
		font-weight: 750;
		letter-spacing: 0.16em;
	}

	.eyebrow {
		margin: 0 0 4px;
	}

	h1 {
		margin: 0;
		font-size: 25px;
		letter-spacing: -0.035em;
	}

	.subtitle {
		margin: 4px 0 0;
		color: #91a4be;
		font-size: 13px;
	}

	header label {
		display: grid;
		gap: 6px;
		color: #91a4be;
		font-size: 11px;
	}

	select {
		min-width: 190px;
		padding: 9px 34px 9px 12px;
		border: 1px solid #263852;
		border-radius: 8px;
		background: #111d2e;
		color: #e7eefb;
		font: inherit;
	}

	.tailnet-badge {
		padding: 9px 12px;
		border: 1px solid #263852;
		border-radius: 8px;
		background: #111d2e;
		color: #bdcbe0;
		font-size: 12px;
	}

	.legend {
		display: flex;
		align-items: center;
		gap: 25px;
		margin: 34px 0 14px;
		padding: 13px 16px;
		border: 1px solid #1c2a3e;
		border-radius: 10px;
		background: #101a2a;
		color: #a9bad0;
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
		background: #56b5ed;
		box-shadow: 0 0 12px #56b5ed77;
	}

	.policy-dot {
		background: #a890ff;
		box-shadow: 0 0 12px #a890ff77;
	}

	.direction {
		margin-left: auto;
		color: #72d9bd;
	}

	.direction span {
		width: 24px;
		border-top: 2px solid #54c9a7;
	}

	.blocked {
		color: #e58b91;
	}

	.blocked span {
		width: 24px;
		border-top: 2px solid #e27075;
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
		border: 1px solid #1c2a3e;
		border-radius: 12px;
		background: radial-gradient(ellipse at 50% 45%, #111f33 0%, #0c1524 70%);
	}

	:global(.svelte-flow__node) {
		white-space: pre-line;
		border: 1px solid #2b5072;
		border-radius: 10px;
		background: #142a40;
		color: #e1eefb;
		font-size: 12px;
		box-shadow: 0 8px 24px #02071155;
	}

	:global(.svelte-flow__node-input),
	:global(.svelte-flow__node-output) {
		border-color: #28648c;
		background: linear-gradient(110deg, #173a53, #13273c);
	}

	:global(.svelte-flow__node-default) {
		border-color: #6555a3;
		background: linear-gradient(130deg, #342c58, #252443);
		color: #eeeaff;
	}

	:global(.svelte-flow__edge-path) {
		stroke: #57c5a5;
		stroke-width: 1.8;
	}

	:global(.svelte-flow__controls button) {
		border-bottom-color: #293b53;
		background: #152338;
		color: #d7e5f7;
		fill: #d7e5f7;
	}

	:global(.svelte-flow__minimap) {
		background: #142238;
	}

	.status-card {
		margin-top: 34px;
		padding: 32px;
		border: 1px solid #263852;
		border-radius: 12px;
		background: #101a2a;
		color: #b6c6dc;
		text-align: center;
	}

	.status-card.error {
		color: #f0c2ba;
	}

	.status-card p {
		margin: 10px 0 0;
	}

	.empty-overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: #91a4be;
		pointer-events: none;
	}

	.flow-note {
		margin: 13px 0 0;
		color: #70849f;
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
		}

		header label,
		.tailnet-badge {
			margin-left: 66px;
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

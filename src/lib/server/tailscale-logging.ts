export function sanitizeEndpoint(endpoint: string): string {
	return endpoint.replace(/\/tailnet\/[^/]+/g, '/tailnet/[redacted]');
}

export function summarizeResult(result: unknown): Record<string, number | string | boolean> {
	if (Array.isArray(result)) return { type: 'array', count: result.length };
	if (!result || typeof result !== 'object') return { type: typeof result };

	const record = result as Record<string, unknown>;
	const summary: Record<string, number | string | boolean> = {
		type: 'object',
		fields: Object.keys(record).length
	};
	for (const key of ['devices', 'tailnets', 'acls', 'grants']) {
		const value = record[key];
		if (Array.isArray(value)) summary[`${key}Count`] = value.length;
	}
	return summary;
}

export function logTailscaleRequest(
	debug: boolean,
	details: {
		method: string;
		endpoint: string;
		status: number | 'error';
		durationMs: number;
		result?: unknown;
	}
): void {
	if (!debug) return;

	const { method, endpoint, status, durationMs, result } = details;
	console.debug('[tailscale]', {
		method,
		endpoint: sanitizeEndpoint(endpoint),
		status,
		durationMs: Math.round(durationMs),
		...(result === undefined ? {} : { result: summarizeResult(result) })
	});
}

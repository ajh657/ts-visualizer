export const DEFAULT_TAILNET = '-';

export function defaultTailnetPath(resource: 'devices' | 'acl'): string {
	return `/tailnet/${DEFAULT_TAILNET}/${resource}`;
}

export function tailscaleApiHeaders(token: string): Record<string, string> {
	return {
		authorization: 'Bearer ' + token,
		accept: 'application/json'
	};
}

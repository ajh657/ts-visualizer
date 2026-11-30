type ServerEnvironment = Record<string, string | undefined>;

export const env =
	(globalThis as typeof globalThis & { process?: { env?: ServerEnvironment } }).process?.env ?? {};

/**
 * Whether an error is a tsrs session's answer to a request it panicked on.
 * The session still runs, but what it was updating may be half-finished.
 */
export function isNativePanic(error: unknown): boolean {
	return error instanceof Error && error.message.startsWith("panic: ");
}

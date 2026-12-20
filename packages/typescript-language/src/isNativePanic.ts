/**
 * Whether an error is the native process's answer to a request it panicked on.
 * The process is still running, but what it was updating may be half-finished.
 */
export function isNativePanic(error: unknown): boolean {
	return error instanceof Error && error.message.startsWith("panic: ");
}

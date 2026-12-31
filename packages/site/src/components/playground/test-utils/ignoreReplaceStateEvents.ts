/**
 * Stops happy-dom's hashchange events for history.replaceState(), which browsers don't send.
 * Tests can still dispatch a plain hashchange Event.
 * @returns A function that stops ignoring the events.
 */
export function ignoreReplaceStateEvents(): () => void {
	function ignoreEvent(event: Event): void {
		if (event instanceof HashChangeEvent) {
			event.stopImmediatePropagation();
		}
	}

	addEventListener("hashchange", ignoreEvent);

	return (): void => {
		removeEventListener("hashchange", ignoreEvent);
	};
}

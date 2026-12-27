import type { PlaygroundChange } from "./types.ts";

/**
 * Finds the one change that turns some code into other code, leaving what they share at each end alone.
 */
export function getPlaygroundCodeChange(
	before: string,
	after: string,
): PlaygroundChange {
	const shortest = Math.min(before.length, after.length);
	let begin = 0;
	let shared = 0;

	while (begin < shortest && before[begin] === after[begin]) {
		begin += 1;
	}

	while (
		shared < shortest - begin &&
		before[before.length - shared - 1] === after[after.length - shared - 1]
	) {
		shared += 1;
	}

	return {
		begin,
		end: before.length - shared,
		text: after.slice(begin, after.length - shared),
	};
}

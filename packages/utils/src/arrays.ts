export type AnyLevelDeep<T> = readonly AnyLevelDeep<T>[] | T;

type Flatten<T> = T extends readonly unknown[] ? Flatten<T[number]> : T[];

export function flatten<T>(values: AnyLevelDeep<T>): Flatten<T> {
	return [values].flat(
		// When using Infinity, TS’s native flattening errors with:
		// Type instantiation is excessively deep and possibly infinite.
		Infinity as 0,
	) as Flatten<T>;
}

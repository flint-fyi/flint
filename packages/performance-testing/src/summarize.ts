export interface Summary {
	mean: number;

	/** Sample standard deviation, when there are enough values to have one. */
	standardDeviation: number | undefined;
}

export function summarize(values: readonly number[]): Summary {
	const mean = values.reduce((sum, value) => sum + value, 0) / values.length;

	return {
		mean,
		standardDeviation:
			values.length > 1
				? Math.sqrt(
						values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
							(values.length - 1),
					)
				: undefined,
	};
}

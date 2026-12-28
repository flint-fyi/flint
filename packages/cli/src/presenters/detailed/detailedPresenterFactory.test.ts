import { PassThrough } from "node:stream";

import { afterEach, describe, expect, it, vi } from "vitest";
import ansiSerializer from "vitest-ansi-serializer";

const initializeContext = {
	configDirectory: process.cwd(),
	configFileName: "flint.config.ts",
	ignoreCache: false,
	runMode: "single-run" as const,
};

expect.addSnapshotSerializer(ansiSerializer);

describe("detailedPresenterFactory", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllEnvs();
	});

	it.each([
		{ columns: 0 },
		{ columns: undefined },
		{ columns: 1 },
		{ columns: 2 },
		{ columns: 3 },
		{ columns: 16 },
		{ columns: 80 },
	])("renders a report with $columns terminal columns", async ({ columns }) => {
		vi.stubEnv("FORCE_COLOR", "3");
		vi.stubEnv("NO_COLOR", undefined);
		vi.stubEnv("NODE_DISABLE_COLORS", undefined);
		vi.resetModules();
		vi.spyOn(process, "stdout", "get").mockReturnValue(
			Object.assign(new PassThrough(), {
				columns,
			}) as unknown as typeof process.stdout,
		);
		const { detailedPresenterFactory } =
			await import("./detailedPresenterFactory.ts");
		const presenter = detailedPresenterFactory.initialize(initializeContext);
		const output = (
			await Array.fromAsync(
				presenter.renderFile({
					file: { filePath: "example.ts", text: "debugger;" },
					reports: [
						{
							about: { id: "example" },
							message: {
								primary: "Example report.",
								secondary: [],
								suggestions: ["Remove it."],
							},
							range: {
								begin: { column: 0, line: 0, raw: 0 },
								end: { column: 8, line: 0, raw: 8 },
							},
						},
					],
				}),
			)
		).join("");

		expect(output).toMatchSnapshot();
	});
});

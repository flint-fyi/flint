import { describe, expect, it } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { applyChangesToFiles } from "./applyChangesToFiles.ts";

const reportBase = {
	about: { id: "example" },
	message: { primary: "", secondary: [], suggestions: [] },
	range: {
		begin: { column: 0, line: 0, raw: 0 },
		end: { column: 1, line: 0, raw: 1 },
	},
};

describe(applyChangesToFiles, () => {
	it("skips a suggestion in every file when one of its files changed since linting", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		host.vfsUpsertFile("/root/source.ts", "abc");
		host.vfsUpsertFile("/root/other.ts", "edited");

		const written = await applyChangesToFiles(
			host,
			new Map([
				[
					"/root/other.ts",
					{
						dependencies: new Set<string>(),
						languageReports: [],
						reports: [],
						sourceText: "xyz",
					},
				],
				[
					"/root/source.ts",
					{
						dependencies: new Set<string>(),
						languageReports: [],
						reports: [
							{
								...reportBase,
								fix: [{ range: { begin: 2, end: 3 }, text: "C" }],
								suggestions: [
									{
										files: {
											"/root/other.ts": [
												{ range: { begin: 0, end: 1 }, text: "X" },
											],
											"/root/source.ts": [
												{ range: { begin: 0, end: 1 }, text: "A" },
											],
										},
										id: "rename",
									},
								],
							},
						],
						sourceText: "abc",
					},
				],
			]),
			new Set(["example:rename"]),
		);

		expect(written).toEqual(["/root/source.ts"]);
		expect(host.readFileSync("/root/source.ts")).toBe("abC");
		expect(host.readFileSync("/root/other.ts")).toBe("edited");
	});
});

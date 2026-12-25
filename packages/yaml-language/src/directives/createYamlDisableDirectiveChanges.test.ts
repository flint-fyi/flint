import { describe, expect, it, vi } from "vitest";
import { parse } from "yaml-unist-parser";

import { applyChangesToText, type FileChange } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import { createYamlDisableDirectiveChanges } from "./createYamlDisableDirectiveChanges.ts";
import { parseDirectivesFromYamlFile } from "./parseDirectivesFromYamlFile.ts";

vi.mock("yaml-unist-parser", async (importOriginal) => {
	const original = await importOriginal<{ parse: typeof parse }>();
	return { ...original, parse: vi.fn(original.parse) };
});

function applyChange(change: FileChange | undefined, sourceText: string) {
	return applyChangesToText(
		[[nullThrows(change, "Change is expected to be created")]],
		sourceText,
	);
}

function createChanges(sourceText: string, line: number) {
	return createYamlDisableDirectiveChanges({
		filePath: "file.yaml",
		line,
		selection: "plugin/rule",
		sourceText,
	});
}

describe(createYamlDisableDirectiveChanges, () => {
	it("inserts directives as hash comments", () => {
		const sourceText = "key: value\n";
		const { file, nextLine } = createChanges(sourceText, 0);

		expect(applyChange(file, sourceText)).toBe(
			"# flint-disable-file plugin/rule\nkey: value\n",
		);
		expect(applyChange(nextLine, sourceText)).toBe(
			"# flint-disable-next-line plugin/rule\nkey: value\n",
		);
	});

	it("inserts a next-line directive with the indentation of a nested key", () => {
		const sourceText = "parent:\n  child: value\n";

		expect(applyChange(createChanges(sourceText, 1).nextLine, sourceText)).toBe(
			"parent:\n  # flint-disable-next-line plugin/rule\n  child: value\n",
		);
	});

	it.each([
		["a block scalar", "run: |\n  echo one\n  echo two\n", 2],
		[
			"a block scalar that holds directive text",
			"run: |\n  # flint-disable-next-line other/rule\n  echo two\n",
			2,
		],
		["a multiline plain scalar", "key: first\n  second\n", 1],
		["a multiline quoted scalar", 'key: "first\n  second"\n', 1],
	])(
		"creates only the file directive for a line inside %s",
		(_name, sourceText, line) => {
			expect(Object.keys(createChanges(sourceText, line))).toEqual(["file"]);
		},
	);

	it("inserts the file directive after a shebang", () => {
		const sourceText = "#!/usr/bin/env ansible-playbook\nkey: value\n";
		const changed = applyChange(createChanges(sourceText, 1).file, sourceText);

		expect(changed).toBe(
			"#!/usr/bin/env ansible-playbook\n# flint-disable-file plugin/rule\nkey: value\n",
		);
		expect(parseDirectivesFromYamlFile(parse(changed), changed)).toMatchObject({
			directives: [{ selections: ["plugin/rule"], type: "disable-file" }],
			reports: [],
		});
	});

	it("creates no file directive for a shebang without a line after it", () => {
		expect(
			createChanges("#!/usr/bin/env ansible-playbook", 0).file,
		).toBeUndefined();
	});

	it.each([
		["a shebang with lines after it", "#!/usr/bin/env node\nkey: value\n"],
		["a shebang without a line after it", "#!/usr/bin/env node"],
	])("creates no next-line directive above %s", (_name, sourceText) => {
		expect(createChanges(sourceText, 0).nextLine).toBeUndefined();
	});

	it("keeps a file directive valid when a next-line directive goes above it", () => {
		const sourceText = "# flint-disable-file other/rule\nkey: value\n";
		const changed = applyChange(
			createChanges(sourceText, 0).nextLine,
			sourceText,
		);

		expect(parseDirectivesFromYamlFile(parse(changed), changed)).toMatchObject({
			directives: [{ type: "disable-next-line" }, { type: "disable-file" }],
			reports: [],
		});
	});

	it("creates no directives for a file with a syntax error", () => {
		expect(createChanges("a: b: c\n", 0)).toEqual({});
	});

	it("rethrows errors that are not syntax errors", () => {
		vi.mocked(parse).mockImplementationOnce(() => {
			throw new TypeError("Unexpected crash.");
		});

		expect(() => createChanges("key: value\n", 0)).toThrow("Unexpected crash.");
	});

	it.each([
		["a file without directives", "key: value\n", 0, ["plugin/rule"]],
		["a file with a document marker", "---\nkey: value\n", 1, ["plugin/rule"]],
		[
			"a file with a file directive",
			"# flint-disable-file other/rule\nkey: value\n",
			1,
			["other/rule", "plugin/rule"],
		],
		[
			"a file with a file directive after a blank line",
			"\n# flint-disable-file other/rule\nkey: value\n",
			2,
			["other/rule", "plugin/rule"],
		],
		[
			"a file with a file directive after a schema comment",
			"# yaml-language-server: $schema=https://example.com/schema.json\n# flint-disable-file other/rule\nkey: value\n",
			2,
			["other/rule", "plugin/rule"],
		],
	])(
		"creates a file directive without directive reports for %s",
		(_name, sourceText, line, selections) => {
			const changed = applyChange(
				createChanges(sourceText, line).file,
				sourceText,
			);

			expect(
				parseDirectivesFromYamlFile(parse(changed), changed),
			).toMatchObject({
				directives: [{ selections, type: "disable-file" }],
				reports: [],
			});
		},
	);

	it("adds to an existing next-line directive so both selections cover its line", () => {
		const sourceText = "# flint-disable-next-line other/rule\nkey: value\n";
		const changed = applyChange(
			createChanges(sourceText, 1).nextLine,
			sourceText,
		);

		expect(parseDirectivesFromYamlFile(parse(changed), changed)).toMatchObject({
			directives: [
				{
					range: { begin: { line: 0 } },
					selections: ["other/rule", "plugin/rule"],
					type: "disable-next-line",
				},
			],
			reports: [],
		});
	});
});

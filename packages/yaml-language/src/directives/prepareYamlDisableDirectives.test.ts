import { visit } from "unist-util-visit";
import { describe, expect, it } from "vitest";
import { parse } from "yaml-unist-parser";

import { applyChangesToText, type FileChange } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import { parseDirectivesFromYamlFile } from "./parseDirectivesFromYamlFile.ts";
import { prepareYamlDisableDirectives } from "./prepareYamlDisableDirectives.ts";

function applyChange(
	change: FileChange | undefined,
	sourceText: string,
): string {
	return applyChangesToText(
		[[nullThrows(change, "Change is expected to be created")]],
		sourceText,
	);
}

function createChanges(
	sourceText: string,
	line: number,
): { file: FileChange | undefined; nextLine: FileChange | undefined } {
	const root = parse(sourceText);
	const creator = prepareYamlDisableDirectives(
		root,
		sourceText,
		parseDirectivesFromYamlFile(root, sourceText),
	);
	return {
		file: creator?.createFileChange("plugin/rule"),
		nextLine: creator?.createNextLineChange(line, "plugin/rule"),
	};
}

function getScalarValues(sourceText: string): string[] {
	const values: string[] = [];
	visit(parse(sourceText), (node) => {
		if ("value" in node) {
			values.push(node.value);
		}
	});
	return values;
}

describe(prepareYamlDisableDirectives, () => {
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
		["a trailing blank line in a literal", "key: |+\n  first\n\nnext: 1\n", 2],
		[
			"a trailing indented line in a folded scalar",
			"key: >\n  first\n  \nnext: 1\n",
			2,
		],
		["a multiline plain scalar", "key: first\n  second\n", 1],
		["a multiline quoted scalar", 'key: "first\n  second"\n', 1],
		[
			"a block scalar after a lone carriage return",
			"# note\rmore\nkey: |\n  functon\nnext: 1\n",
			3,
		],
		["a comment split by a lone carriage return", "# note\rmore\nkey: 1\n", 1],
	])(
		"creates only the file directive for a line inside %s",
		(_name, sourceText, line) => {
			const { file, nextLine } = createChanges(sourceText, line);
			expect(file).toBeDefined();
			expect(nextLine).toBeUndefined();
		},
	);

	it.each(["|", "|+", ">-", ">+"])(
		"keeps the value of a %s scalar when disabling the following key",
		(style) => {
			const sourceText = "key: " + style + "\n  one\n  two\n\nnext: 1\n";
			const changed = applyChange(
				createChanges(sourceText, 4).nextLine,
				sourceText,
			);

			expect(changed).toContain(
				"# flint-disable-next-line plugin/rule\nnext: 1",
			);
			expect(getScalarValues(changed)).toEqual(getScalarValues(sourceText));
		},
	);

	it.each([
		["|\ntext\n---\n", 2],
		[">-\r\ntext\r\n--- next\r\n", 2],
		["|\n  \n---\n", 2],
		["--- |\ntext\n\n--- next\n", 3],
		["|\ntext\n\n...\n# footer\n", 3],
	])("avoids adding a comment to the root scalar in %j", (sourceText, line) => {
		expect(createChanges(sourceText, line).nextLine).toBeUndefined();
	});

	it.each([
		["the first document", "---\n", 0],
		["a document after an explicit end", "a: 1\n...\n---\n", 2],
		["a document after a blank line", "a: 1\n\n---\n", 2],
		["a document after a comment", "a: 1\n# comment\n---\n", 2],
		[
			"a document after an existing next-line directive",
			"a: 1\n# flint-disable-next-line other/rule\n---\n",
			2,
		],
		[
			"a document after a blank line and a lone carriage return",
			"# note\rmore\na: 1\n\n---\n",
			4,
		],
	])(
		"creates only the file directive when %s is empty",
		(_name, sourceText, line) => {
			const { file, nextLine } = createChanges(sourceText, line);
			expect(file).toBeDefined();
			expect(nextLine).toBeUndefined();
		},
	);

	it.each([
		["an empty document after content", "a: 1\n---\n", 1],
		["an empty document after a block scalar", "|\n  text\n---\n", 2],
		["a document after an explicitly indented scalar", "|1\n---\n", 1],
		["an empty document after an empty document", "---\n---\n", 1],
		["a document with content", '--- "hello"\n', 0],
		["a document with content after a gap", 'a: 1\n\n--- "hello"\n', 2],
	])("inserts a next-line directive above %s", (_name, sourceText, line) => {
		const lines = sourceText.split("\n");
		lines.splice(line, 0, "# flint-disable-next-line plugin/rule");
		expect(
			applyChange(createChanges(sourceText, line).nextLine, sourceText),
		).toBe(lines.join("\n"));
	});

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

	it.each([
		["a file without directives", "key: value\n", 0, ["plugin/rule"]],
		["a file with a document marker", "---\nkey: value\n", 1, ["plugin/rule"]],
		[
			"a file directive after a document marker",
			"---\n# flint-disable-file other/rule\nkey: value\n",
			2,
			["other/rule", "plugin/rule"],
		],
		[
			"a file directive after a version directive",
			"%YAML 1.2\n# flint-disable-file other/rule\n---\nkey: value\n",
			3,
			["other/rule", "plugin/rule"],
		],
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

	it.each([
		"# flint-disable-next-line other/rule\nkey: value\n",
		"#flint-disable-next-line other/rule\nkey: value\n",
		"first: 1 # flint-disable-next-line other/rule  \r\nkey: value\r\n",
		"key: | # flint-disable-next-line other/rule\n  value\n",
	])("extends the directive targeting the next line in %j", (sourceText) => {
		const changed = applyChange(
			createChanges(sourceText, 1).nextLine,
			sourceText,
		);

		expect(changed).toBe(
			sourceText.replace("other/rule", "other/rule plugin/rule"),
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

	it("preserves the byte order mark and Windows line breaks", () => {
		const sourceText = "\uFEFFkey: value\r\n";
		const { file, nextLine } = createChanges(sourceText, 0);

		expect(applyChange(file, sourceText)).toBe(
			"\uFEFF# flint-disable-file plugin/rule\r\nkey: value\r\n",
		);
		expect(applyChange(nextLine, sourceText)).toBe(
			"\uFEFF# flint-disable-next-line plugin/rule\r\nkey: value\r\n",
		);
	});

	it("ignores directive text inside a quoted value", () => {
		const sourceText =
			'first: "# flint-disable-next-line other/rule"\nkey: value\n';
		expect(applyChange(createChanges(sourceText, 1).nextLine, sourceText)).toBe(
			'first: "# flint-disable-next-line other/rule"\n# flint-disable-next-line plugin/rule\nkey: value\n',
		);
	});

	it("extends only the first of multiple file directives", () => {
		const sourceText =
			"# flint-disable-file first/rule\n# flint-disable-file second/rule\nkey: value\n";
		expect(applyChange(createChanges(sourceText, 2).file, sourceText)).toBe(
			sourceText.replace("first/rule", "first/rule plugin/rule"),
		);
	});

	it("does not append to a misplaced file directive", () => {
		const sourceText = "key: value\n# flint-disable-file other/rule\n";
		expect(applyChange(createChanges(sourceText, 0).file, sourceText)).toBe(
			"# flint-disable-file plugin/rule\n" + sourceText,
		);
	});

	it.each([-1, 1, 3])("skips blank or missing line %i", (line) => {
		expect(
			createChanges("key: value\n\nnext: 1", line).nextLine,
		).toBeUndefined();
	});
});

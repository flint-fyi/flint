import { describe, expect, it } from "vitest";
import { TextDocument } from "vscode-languageserver-textdocument";

import { applyChangesToText } from "@flint.fyi/core";

import { createDisableDirectiveChanges } from "./disableDirectives.ts";

function applyDisableDirectives(
	filePath: string,
	text: string,
	line: number,
): undefined | { file?: string; line?: string } {
	const changes = createDisableDirectiveChanges(
		filePath,
		"plugin/rule",
		line,
		TextDocument.create("file:///file", "plaintext", 0, text),
	);

	return (
		changes && {
			...(changes.file && { file: applyChangesToText([[changes.file]], text) }),
			...(changes.line && { line: applyChangesToText([[changes.line]], text) }),
		}
	);
}

describe(createDisableDirectiveChanges, () => {
	it("inserts TypeScript directives above the line with its indentation", () => {
		expect(
			applyDisableDirectives("file.ts", "if (value) {\n\tcall();\n}\n", 1),
		).toEqual({
			file: "// flint-disable-file plugin/rule\nif (value) {\n\tcall();\n}\n",
			line: "if (value) {\n\t// flint-disable-next-line plugin/rule\n\tcall();\n}\n",
		});
	});

	it("inserts YAML directives as hash comments", () => {
		expect(applyDisableDirectives("file.yml", "key: value\n", 0)).toEqual({
			file: "# flint-disable-file plugin/rule\nkey: value\n",
			line: "# flint-disable-next-line plugin/rule\nkey: value\n",
		});
	});

	it("inserts Markdown directives as HTML comments", () => {
		expect(applyDisableDirectives("file.md", "# Title\n", 0)).toEqual({
			file: "<!-- flint-disable-file plugin/rule -->\n# Title\n",
			line: "<!-- flint-disable-next-line plugin/rule -->\n# Title\n",
		});
	});

	it.each([
		[
			"file.ts",
			"\t// flint-disable-next-line other/rule\n\tcall();\n",
			"\t// flint-disable-next-line other/rule plugin/rule\n\tcall();\n",
		],
		[
			"file.yaml",
			"# flint-disable-next-line other/rule  \nkey: value\n",
			"# flint-disable-next-line other/rule plugin/rule  \nkey: value\n",
		],
		[
			"file.md",
			"<!-- flint-disable-next-line other/rule -->\n# Title\n",
			"<!-- flint-disable-next-line other/rule plugin/rule -->\n# Title\n",
		],
		[
			"file.ts",
			"//flint-disable-next-line other/rule\ncall();\n",
			"//flint-disable-next-line other/rule plugin/rule\ncall();\n",
		],
		[
			"file.yaml",
			"#flint-disable-next-line other/rule\nkey: value\n",
			"#flint-disable-next-line other/rule plugin/rule\nkey: value\n",
		],
		[
			"file.md",
			"<!--flint-disable-next-line other/rule-->\n# Title\n",
			"<!--flint-disable-next-line other/rule plugin/rule-->\n# Title\n",
		],
	])(
		"adds the rule to an existing next-line directive in %s",
		(filePath, text, expected) => {
			expect(applyDisableDirectives(filePath, text, 1)?.line).toBe(expected);
		},
	);

	it.each([
		[
			"JSX children",
			"file.tsx",
			"const element = (\n\t<div>\n\t\t<img />\n\t</div>\n);\n",
			2,
		],
		[
			"a template literal",
			"file.ts",
			"const query = `\n\tSELECT *\n\tFROM rows\n`;\n",
			2,
		],
		[
			"a block comment",
			"file.ts",
			"/**\n * Describes the call.\n */\ncall();\n",
			1,
		],
		[
			"a template literal that holds directive text",
			"file.ts",
			"const text = `\n// flint-disable-next-line other/rule\ncall();\n`;\n",
			2,
		],
		["a YAML block scalar", "file.yaml", "run: |\n  echo one\n  echo two\n", 2],
		["a multiline YAML plain scalar", "file.yaml", "key: first\n  second\n", 1],
		[
			"a Markdown fenced code block",
			"file.md",
			"```js\nfirst();\nsecond();\n```\n",
			2,
		],
		[
			"a Markdown indented code block",
			"file.md",
			"Text.\n\n    first();\n    second();\n",
			2,
		],
		[
			"a Markdown table",
			"file.md",
			"| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n",
			3,
		],
		["a Markdown paragraph", "file.md", "First line\nsecond line\n", 1],
	])(
		"offers only the file directive for a line inside %s",
		(_name, filePath, text, line) => {
			expect(
				Object.keys(applyDisableDirectives(filePath, text, line) ?? {}),
			).toEqual(["file"]);
		},
	);

	it.each([
		["the first line of", 0],
		["a line inside", 1],
	])("offers no directive for %s Markdown front matter", (_name, line) => {
		expect(
			applyDisableDirectives(
				"file.md",
				"---\ntitle: Title\n---\n\nText\n",
				line,
			),
		).toEqual({});
	});

	it("inserts a YAML line directive with the indentation of a nested key", () => {
		expect(
			applyDisableDirectives("file.yaml", "parent:\n  child: value\n", 1)?.line,
		).toBe(
			"parent:\n  # flint-disable-next-line plugin/rule\n  child: value\n",
		);
	});

	it("inserts a Markdown line directive above a later list item", () => {
		expect(
			applyDisableDirectives("file.md", "- first\n- second\n", 1)?.line,
		).toBe("- first\n<!-- flint-disable-next-line plugin/rule -->\n- second\n");
	});

	it("inserts a line directive above a JSX element outside JSX children", () => {
		expect(
			applyDisableDirectives(
				"file.tsx",
				"const element = (\n\t<img />\n);\n",
				1,
			)?.line,
		).toBe(
			"const element = (\n\t// flint-disable-next-line plugin/rule\n\t<img />\n);\n",
		);
	});

	it("keeps Windows line breaks", () => {
		expect(applyDisableDirectives("file.ts", "a;\r\nb;\r\n", 1)).toEqual({
			file: "// flint-disable-file plugin/rule\r\na;\r\nb;\r\n",
			line: "a;\r\n// flint-disable-next-line plugin/rule\r\nb;\r\n",
		});
	});

	it("inserts the file directive after a shebang", () => {
		expect(
			applyDisableDirectives("file.js", "#!/usr/bin/env node\ncall();\n", 1)
				?.file,
		).toBe("#!/usr/bin/env node\n// flint-disable-file plugin/rule\ncall();\n");
	});

	it("skips the file directive for Markdown front matter", () => {
		expect(
			applyDisableDirectives("file.md", "---\ntitle: Title\n---\n\nText\n", 4),
		).toEqual({
			line: "---\ntitle: Title\n---\n\n<!-- flint-disable-next-line plugin/rule -->\nText\n",
		});
	});

	it("returns undefined for files without directive comments", () => {
		expect(applyDisableDirectives("file.json", "{}", 0)).toBeUndefined();
	});
});

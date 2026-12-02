import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "./createLanguage.ts";

describe(createLanguage, () => {
	it("does not run a file's visitors when no rule has visitors", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
		const runFileVisitors = vi.fn();
		const language = createLanguage<{ node: object }>({
			about: { name: "Test" },
			createFileFactory: () => ({
				createFile: (about) => ({ about, runFileVisitors, services: {} }),
			}),
		});
		using file = language.createFileFactory(host).createFile({
			filePath: "file.txt",
			filePathAbsolute: "/file.txt",
			sourceText: "",
		});

		file.runFileVisitors([{ services: {}, visitors: {} }]);

		expect(runFileVisitors).not.toHaveBeenCalled();
	});
});

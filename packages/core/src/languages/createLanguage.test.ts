import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "./createLanguage.ts";

describe(createLanguage, () => {
	it("reports a file's language reports before the definition's language reports", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
		const language = createLanguage({
			about: { name: "Test" },
			createFileFactory: () => ({
				createFile: (about) => ({
					about,
					languageReports: [{ text: "From the file." }],
					services: {},
				}),
			}),
			getLanguageReports: () => [{ text: "From the definition." }],
			runFileVisitors: vi.fn(),
		});
		using file = language.createFileFactory(host).createFile({
			filePath: "file.txt",
			filePathAbsolute: "/file.txt",
			sourceText: "",
		});

		expect(language.getLanguageReports(file, host)).toEqual([
			{ text: "From the file." },
			{ text: "From the definition." },
		]);
	});
});

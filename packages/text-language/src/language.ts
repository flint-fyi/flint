import { createLanguage, type Language } from "@flint.fyi/core";

import type { TextFileServices, TextNodes } from "./types.ts";

export const textLanguage: Language<TextNodes, TextFileServices> =
	createLanguage({
		about: {
			name: "Text",
		},
		createFileFactory: () => {
			return {
				createFile: (data) => {
					return {
						about: data,
						services: data,
					};
				},
			};
		},
		runFileVisitors: (file, fileVisitors) => {
			const { sourceText } = file.services;
			let lines: string[] | undefined;

			for (const visitors of fileVisitors) {
				visitors.file?.(sourceText);

				if (!visitors.line) {
					continue;
				}

				lines ??= sourceText.split(/\r\n|\n|\r/);

				for (const line of lines) {
					visitors.line(line);
				}
			}
		},
	});

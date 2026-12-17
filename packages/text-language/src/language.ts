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
						runFileVisitors: (fileVisitors) => {
							const { sourceText } = data;
							let lines: string[] | undefined;

							for (const { services, visitors } of fileVisitors) {
								visitors.file?.(sourceText, services);

								if (visitors.line) {
									lines ??= sourceText.split(/\r\n|\n|\r/);

									for (const line of lines) {
										visitors.line(line, services);
									}
								}
							}
						},
						services: data,
					};
				},
			};
		},
	});

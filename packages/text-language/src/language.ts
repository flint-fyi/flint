import {
	createLanguage,
	getFileVisitorSubscriptions,
	type Language,
} from "@flint.fyi/core";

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
						runFileVisitors: ({ enter }) => {
							const { sourceText } = data;

							for (const subscription of getFileVisitorSubscriptions(
								enter,
								"file",
							) ?? []) {
								subscription(sourceText);
							}

							const lineSubscriptions = getFileVisitorSubscriptions(
								enter,
								"line",
							);
							if (!lineSubscriptions) {
								return;
							}

							for (const line of sourceText.split(/\r\n|\n|\r/)) {
								for (const subscription of lineSubscriptions) {
									subscription(line);
								}
							}
						},
						services: data,
					};
				},
			};
		},
	});

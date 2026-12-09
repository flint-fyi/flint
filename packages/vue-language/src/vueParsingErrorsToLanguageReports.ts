import type { CompilerError } from "@vue/compiler-dom";

import type { LanguageReports } from "@flint.fyi/core";

export function vueParsingErrorsToLanguageReports(
	errors: (CompilerError | SyntaxError)[],
): LanguageReports {
	return errors.map((error) => {
		const code = "code" in error ? `VUE${error.code}` : "VUE";
		return {
			code,
			kind: "syntax",
			source: "vue",
			text: `${code}: ${error.name} - ${error.message}`,
			...("code" in error &&
				error.loc != null && {
					range: {
						begin: error.loc.start.offset,
						end: error.loc.end.offset,
					},
				}),
		};
	});
}

import { serverFS } from "tsrs/fs";
import { toRootedFilePath } from "tsrs/path";
import { API, type Diagnostic, type Program } from "tsrs/sync";
import { describe, expect, it, vi } from "vitest";

import { createTsrsTransport } from "./createTsrsTransport.ts";
import { getTypeScriptDiagnostics } from "./getTypeScriptDiagnostics.ts";

const fileName = toRootedFilePath("/repo/index.ts", undefined);
const sourceText = `
export const syntax = ;
let duplicate;
let duplicate;
const typed: string = 1;
/** @deprecated */
function obsolete(): void {}
obsolete();
export const declaration = class {};
`;

function createDiagnostic(
	text: string,
	detail: string,
	detailMessageChain?: readonly Diagnostic[],
): Diagnostic {
	return {
		category: 1,
		code: 1234,
		end: 1,
		fileName,
		messageChain: [
			{
				...(detailMessageChain && { messageChain: [...detailMessageChain] }),
				category: 1,
				code: 1234,
				end: 0,
				pos: 0,
				text: detail,
			},
		],
		pos: 0,
		text,
	};
}

function createProgram(
	diagnostics: readonly Diagnostic[],
	globalDiagnostics: readonly Diagnostic[] = [],
): Program {
	return {
		getCompilerOptions: () => ({}),
		getConfigFileParsingDiagnostics: () => diagnostics,
		getGlobalDiagnostics: () => globalDiagnostics,
		getProgramDiagnostics: () => diagnostics,
		getSemanticDiagnostics: () => [],
		getSyntacticDiagnostics: () => [],
	} as unknown as Program;
}

function flattenNativeMessage(diagnostic: Diagnostic): string[] {
	return [
		diagnostic.text,
		...(diagnostic.messageChain ?? []).flatMap(flattenNativeMessage),
	];
}

function getNativeDiagnostics(declaration: boolean): {
	diagnostics: unknown[];
	directCategories: {
		bind: number;
		declaration: number;
		suggestion: number;
	};
} {
	const api = new API({
		fs: {
			directoryExists: serverFS.useOS,
			fileExists: (requestedFileName) => requestedFileName === fileName,
			getAccessibleEntries: serverFS.useOS,
			readFile: (requestedFileName) =>
				requestedFileName === fileName ? sourceText : undefined,
			realpath: serverFS.useOS,
			removeFile: serverFS.useOS,
			stat: serverFS.useOS,
			writeFile: serverFS.useOS,
		},
		transport: createTsrsTransport({ caseSensitive: true, cwd: "/repo" }),
	});
	const program = api.createProgram([fileName], {
		declaration,
		isolatedDeclarations: declaration,
		noLib: true,
		strict: true,
	});

	try {
		return {
			diagnostics: getTypeScriptDiagnostics(program, fileName).map(
				normalizeNativeDiagnostic,
			),
			directCategories: {
				bind: program.getBindDiagnostics(fileName).length,
				declaration: program.getDeclarationDiagnostics(fileName).length,
				suggestion: program.getSuggestionDiagnostics(fileName).length,
			},
		};
	} finally {
		program.dispose();
		api.close();
	}
}

function normalizeNativeDiagnostic(diagnostic: Diagnostic): unknown {
	return {
		category: diagnostic.category,
		code: diagnostic.code,
		end: diagnostic.end,
		fileName: diagnostic.fileName,
		message: flattenNativeMessage(diagnostic),
		pos: diagnostic.pos,
	};
}

describe("getTypeScriptDiagnostics", () => {
	it("sorts message chains by shape, then parent text before descendants", () => {
		const parentFirst = createDiagnostic("Head", "A parent", [
			createDiagnostic("z descendant", "detail"),
		]);
		const descendantFirst = createDiagnostic("Head", "B parent", [
			createDiagnostic("a descendant", "detail"),
		]);

		expect(
			getTypeScriptDiagnostics(
				createProgram([descendantFirst, parentFirst]),
				fileName,
			),
		).toEqual([parentFirst, descendantFirst]);
	});

	it("preserves diagnostics with the same head and different message-chain details", () => {
		const first = createDiagnostic("Head", "First detail");
		const second = createDiagnostic("Head", "Second detail");

		expect(
			getTypeScriptDiagnostics(createProgram([second, first]), fileName),
		).toEqual([first, second]);
	});

	it("preserves diagnostics with different related information", () => {
		const first = {
			...createDiagnostic("Head", "Detail"),
			relatedInformation: [createDiagnostic("First related", "Detail")],
		};
		const second = {
			...createDiagnostic("Head", "Detail"),
			relatedInformation: [createDiagnostic("Second related", "Detail")],
		};

		expect(
			getTypeScriptDiagnostics(createProgram([second, first]), fileName),
		).toEqual([first, second]);
	});

	it("sorts a diagnostic with a message chain before one without when they otherwise match", () => {
		const withChain = createDiagnostic("Head", "Detail");
		const withoutChain: Diagnostic = {
			category: withChain.category,
			code: withChain.code,
			end: withChain.end,
			fileName,
			pos: withChain.pos,
			text: withChain.text,
		};

		expect(
			getTypeScriptDiagnostics(
				createProgram([withoutChain, withChain]),
				fileName,
			),
		).toEqual([withChain, withoutChain]);
	});

	it("sorts a longer message chain first when the chains otherwise match", () => {
		const shorter = createDiagnostic("Head", "Detail");
		const longer = {
			...shorter,
			messageChain: [
				...(shorter.messageChain ?? []),
				...(shorter.messageChain ?? []),
			],
		};

		expect(
			getTypeScriptDiagnostics(createProgram([shorter, longer]), fileName),
		).toEqual([longer, shorter]);
	});

	it("sorts by nested message chain shape when the top-level chains have the same length", () => {
		const nestedShorter = createDiagnostic("Head", "Detail", [
			createDiagnostic("Nested", "Detail"),
		]);
		const nestedLonger = createDiagnostic("Head", "Detail", [
			createDiagnostic("Nested", "Detail"),
			createDiagnostic("Nested", "Detail"),
		]);

		expect(
			getTypeScriptDiagnostics(
				createProgram([nestedShorter, nestedLonger]),
				fileName,
			),
		).toEqual([nestedLonger, nestedShorter]);
	});

	it("sorts a diagnostic with related information before one without when they otherwise match", () => {
		const withoutRelated = createDiagnostic("Head", "Detail");
		const withRelated = {
			...withoutRelated,
			relatedInformation: [createDiagnostic("Related", "Detail")],
		};

		expect(
			getTypeScriptDiagnostics(
				createProgram([withoutRelated, withRelated]),
				fileName,
			),
		).toEqual([withRelated, withoutRelated]);
	});

	it("sorts more related information first when the related information otherwise matches", () => {
		const fewer = {
			...createDiagnostic("Head", "Detail"),
			relatedInformation: [createDiagnostic("Related", "Detail")],
		};
		const more = {
			...fewer,
			relatedInformation: [
				createDiagnostic("Related", "Detail"),
				createDiagnostic("Related", "Detail"),
			],
		};

		expect(
			getTypeScriptDiagnostics(createProgram([fewer, more]), fileName),
		).toEqual([more, fewer]);
	});

	it("omits configuration diagnostics when they are not included", () => {
		const configuration = createDiagnostic("Configuration", "Detail");
		const global = Object.fromEntries(
			Object.entries(configuration).filter(([key]) => key !== "fileName"),
		) as Diagnostic;
		const program = createProgram([configuration], [global]);

		expect(
			getTypeScriptDiagnostics(program, fileName, {
				includeConfigurationDiagnostics: false,
			}),
		).toEqual([]);
		expect(getTypeScriptDiagnostics(program, fileName)).toEqual([
			global,
			configuration,
		]);
	});

	it("returns diagnostics sorted and deduplicated", () => {
		const diagnostics = getNativeDiagnostics(true).diagnostics as {
			code: number;
			fileName?: string;
			pos: number;
		}[];

		expect(diagnostics).toEqual(
			diagnostics.toSorted(
				(left, right) =>
					(left.fileName ?? "").localeCompare(right.fileName ?? "") ||
					left.pos - right.pos ||
					left.code - right.code,
			),
		);
		expect(
			new Set(diagnostics.map((diagnostic) => JSON.stringify(diagnostic))),
		).toHaveLength(diagnostics.length);
	});

	it("asks for program-wide diagnostics once per program when reporting several files", () => {
		const global = createDiagnostic("Global", "detail");
		const program = createProgram([], [global]);
		const getGlobalDiagnostics = vi.spyOn(program, "getGlobalDiagnostics");
		const getProgramDiagnostics = vi.spyOn(program, "getProgramDiagnostics");

		expect(getTypeScriptDiagnostics(program, "/repo/a.ts")).toEqual([global]);
		expect(getTypeScriptDiagnostics(program, "/repo/b.ts")).toEqual([global]);
		expect(getGlobalDiagnostics).toHaveBeenCalledOnce();
		expect(getProgramDiagnostics).toHaveBeenCalledOnce();
	});
});

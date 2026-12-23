import { SyntaxKind } from "typescript-native/ast";
import type { Checker, TypeReference } from "typescript-native/sync";
import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import {
	createCachedChecker,
	type BatchRequests,
} from "./createCachedChecker.ts";
import { createTypeScriptProjectSession } from "./createTypeScriptProjectSession.ts";
import type * as AST from "./types/ast.ts";
import { forEachChild } from "./utils/forEachChild.ts";
import { getTypeProperty } from "./utils/getTypeProperty.ts";

const configFilePath = "/repo/tsconfig.json";
const indexFilePath = "/repo/src/index.ts";
const libFilePath = "/repo/src/lib.d.ts";
const otherFilePath = "/repo/src/other.ts";

function collectNodes(
	sourceFile: AST.SourceFile,
	kinds: SyntaxKind[],
): AST.AnyNode[] {
	const nodes: AST.AnyNode[] = [];
	const visit = (node: AST.AnyNode): undefined => {
		if (kinds.includes(node.kind)) {
			nodes.push(node);
		}
		forEachChild(node, visit);
	};
	forEachChild(sourceFile, visit);
	return nodes;
}

// Identifiers that refer to something, rather than naming a declaration.
function collectReferences(sourceFile: AST.SourceFile): AST.AnyNode[] {
	return collectNodes(sourceFile, [SyntaxKind.Identifier]).filter(
		(node) =>
			node.parent.kind !== SyntaxKind.ImportSpecifier &&
			(node.parent as { readonly name?: AST.Node }).name !== node,
	);
}

const defaultIndexSourceText = `import { other } from "./other.ts";
export const index = other.value;
export const sum = index + other.value;
export const doubled = () => sum * 2;
export const call = doubled();
export const greet = (name: string, count: number) => name.repeat(count);
export const greeting = greet("hi", 2);
export const values = [index, sum];
/** @deprecated Use something else. */
export const legacy = 1;
export const usesLegacy = legacy;
`;

function createFixture(indexSourceText = defaultIndexSourceText) {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
	host.vfsUpsertFile(
		configFilePath,
		JSON.stringify({
			compilerOptions: { noLib: true, strict: true },
			include: ["src"],
		}),
	);
	host.vfsUpsertFile(otherFilePath, "export const other = { value: 1 };");
	host.vfsUpsertFile(
		libFilePath,
		`interface Array<T> { length: number; [index: number]: T }
interface Boolean {}
interface CallableFunction {}
interface Function {}
interface IArguments {}
interface NewableFunction {}
interface Number {}
interface Object {}
interface RegExp {}
interface String {}
`,
	);
	host.vfsUpsertFile(indexFilePath, indexSourceText);
	const session = createTypeScriptProjectSession(host);
	session.update({ openFiles: [indexFilePath, otherFilePath] });
	const project = session.getProjectForFile(indexFilePath);
	if (!project) {
		throw new Error("Expected a project for the index file.");
	}
	const getSourceFile = (filePath: string) => {
		const sourceFile = project.program.getSourceFile(filePath);
		if (!sourceFile) {
			throw new Error(`Expected a source file for ${filePath}.`);
		}
		return sourceFile as AST.SourceFile;
	};
	// The checker's methods are lazily defined getters, which `vi.spyOn`
	// cannot replace, so observe calls through an inheriting object instead.
	const observe = <Name extends keyof Checker>(name: Name) => {
		const method = project.checker[name];
		return Object.assign(vi.fn(method), {
			gen: (method as { gen?: unknown }).gen,
		});
	};
	const spy = observe("getSymbolAtLocation");
	const typeSpy = observe("getTypeAtLocation");
	const signatureSpy = observe("getResolvedSignature");
	const spies = {
		getAliasedSymbol: observe("getAliasedSymbol"),
		getApparentType: observe("getApparentType"),
		getBaseConstraintOfType: observe("getBaseConstraintOfType"),
		getImmediateAliasedSymbol: observe("getImmediateAliasedSymbol"),
		getJsDocTagsOfSymbol: observe("getJsDocTagsOfSymbol"),
		getNonMissingTypeOfSymbol: observe("getNonMissingTypeOfSymbol"),
		getTypeArguments: observe("getTypeArguments"),
		getTypeOfSymbol: observe("getTypeOfSymbol"),
		getTypeOfSymbolAtLocation: observe("getTypeOfSymbolAtLocation"),
		isArrayType: observe("isArrayType"),
	};
	const checker = Object.create(project.checker, {
		...Object.fromEntries(
			Object.entries(spies).map(([name, value]) => [name, { value }]),
		),
		getResolvedSignature: { value: signatureSpy },
		getSymbolAtLocation: { value: spy },
		getTypeAtLocation: { value: typeSpy },
	}) as Checker;
	const batchSpy = vi.fn();
	const batch: BatchRequests = (generators) => {
		batchSpy();
		return session.batch(generators);
	};
	return {
		batch,
		batchSpy,
		checker,
		indexFile: getSourceFile(indexFilePath),
		otherFile: getSourceFile(otherFilePath),
		session,
		signatureSpy,
		spies,
		spy,
		[Symbol.dispose]: () => {
			session[Symbol.dispose]();
		},
		typeSpy,
	};
}

describe(createCachedChecker, () => {
	it("answers identifier lookups with the same symbols as the checker, from one request", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spy } = fixture;
		const prefetching = createCachedChecker(checker, indexFile, batch);
		const identifiers = collectReferences(indexFile);

		expect(identifiers.length).toBeGreaterThan(3);

		const expected = identifiers.map((node) =>
			checker.getSymbolAtLocation(node),
		);
		spy.mockClear();

		const actual = identifiers.map((node) =>
			prefetching.getSymbolAtLocation(node),
		);

		expect(actual).toEqual(expected);
		expect(expected.some((symbol) => symbol !== undefined)).toBe(true);
		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy.mock.calls[0]?.[0]).toBeInstanceOf(Array);
	});

	it("prefetches property accesses and module specifiers too", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spy } = fixture;
		const prefetching = createCachedChecker(checker, indexFile, batch);
		const [propertyAccess] = collectNodes(indexFile, [
			SyntaxKind.PropertyAccessExpression,
		]);
		const [moduleSpecifier] = collectNodes(indexFile, [
			SyntaxKind.StringLiteral,
		]);

		expect(
			prefetching.getSymbolAtLocation(
				nullThrows(propertyAccess, "Expected a property access."),
			)?.name,
		).toBe("value");
		expect(
			prefetching.getSymbolAtLocation(
				nullThrows(moduleSpecifier, "Expected a module specifier."),
			)?.name,
		).toBe('"/repo/src/other"');
		expect(spy).toHaveBeenCalledTimes(1);
	});

	it("does not fetch anything until a symbol is requested", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spy } = fixture;

		const prefetching = createCachedChecker(checker, indexFile, batch);
		prefetching.getTypeAtLocation(
			nullThrows(
				collectNodes(indexFile, [SyntaxKind.Identifier])[0],
				"Expected an identifier.",
			),
		);

		expect(spy).not.toHaveBeenCalled();
	});

	it("passes nodes from other files and array lookups through", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, otherFile, spy } = fixture;
		const prefetching = createCachedChecker(checker, indexFile, batch);
		const otherIdentifiers = collectNodes(otherFile, [SyntaxKind.Identifier]);
		const otherIdentifier = nullThrows(
			otherIdentifiers[0],
			"Expected an identifier.",
		);

		expect(prefetching.getSymbolAtLocation(otherIdentifier)?.name).toBe(
			"other",
		);
		expect(spy).toHaveBeenCalledExactlyOnceWith(otherIdentifier);

		spy.mockClear();
		prefetching.getSymbolAtLocation(otherIdentifiers);

		expect(spy).toHaveBeenCalledExactlyOnceWith(otherIdentifiers);
	});

	it("answers repeated type lookups from memory, then fetches a small file's expressions at once", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, typeSpy } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const identifiers = collectReferences(indexFile);
		const [first, second] = identifiers;
		const firstIdentifier = nullThrows(first, "Expected an identifier.");
		const secondIdentifier = nullThrows(second, "Expected an identifier.");

		const firstType = cached.getTypeAtLocation(firstIdentifier);

		expect(cached.getTypeAtLocation(firstIdentifier)).toBe(firstType);
		expect(typeSpy).toHaveBeenCalledExactlyOnceWith(firstIdentifier);

		// The second miss in a small file fetches the rest in one request.
		cached.getTypeAtLocation(secondIdentifier);

		expect(typeSpy).toHaveBeenCalledTimes(2);
		expect(typeSpy.mock.calls[1]?.[0]).toBeInstanceOf(Array);

		typeSpy.mockClear();
		const expected = identifiers.map((node) => checker.getTypeAtLocation(node));
		typeSpy.mockClear();

		expect(identifiers.map((node) => cached.getTypeAtLocation(node))).toEqual(
			expected,
		);
		expect(typeSpy).not.toHaveBeenCalled();
	});

	it("shares memoized answers between wrappers of the same checker", () => {
		using fixture = createFixture();
		const { batch, batchSpy, checker, indexFile, otherFile, signatureSpy } =
			fixture;
		const [call] = collectNodes(indexFile, [SyntaxKind.CallExpression]);
		const callExpression = nullThrows(call, "Expected a call expression.");
		const forIndex = createCachedChecker(checker, indexFile, batch);
		const forOther = createCachedChecker(checker, otherFile, batch);

		const signature = forIndex.getResolvedSignature(callExpression);

		expect(forOther.getResolvedSignature(callExpression)).toBe(signature);
		expect(signatureSpy).not.toHaveBeenCalled();
		expect(batchSpy).toHaveBeenCalledOnce();
	});

	it("does not override checker methods when they have no cached form", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile } = fixture;
		const prefetching = createCachedChecker(checker, indexFile, batch);
		const [identifier] = collectNodes(indexFile, [SyntaxKind.Identifier]);
		const symbol = nullThrows(
			prefetching.getSymbolAtLocation(
				nullThrows(identifier, "Expected an identifier."),
			),
			"Expected a symbol.",
		);

		const type = prefetching.getTypeOfSymbol(symbol);

		expect(prefetching.typeToString(type)).toBe(checker.typeToString(type));
		expect(symbol.getJsDocTags(prefetching)).toEqual([]);
	});

	it("does not attach generators to shared helpers when wrapping a checker", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile } = fixture;

		createCachedChecker(checker, indexFile, batch);

		expect(getTypeProperty).not.toHaveProperty("gen");
	});

	it("looks up symbols one at a time when the prefetch fails", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spy } = fixture;
		const identifiers = collectReferences(indexFile);
		const expected = identifiers.map((node) =>
			checker.getSymbolAtLocation(node),
		);
		spy.mockClear();
		spy.mockImplementationOnce(() => {
			throw new Error("Prefetch failed.");
		});
		const cached = createCachedChecker(checker, indexFile, batch);

		expect(identifiers.map((node) => cached.getSymbolAtLocation(node))).toEqual(
			expected,
		);
		expect(spy).toHaveBeenCalledTimes(identifiers.length + 1);
	});

	it("rethrows when the native process exits during a prefetch", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spy } = fixture;
		const [identifier] = collectReferences(indexFile);
		spy.mockClear();
		spy.mockImplementationOnce(() => {
			throw new Error("write EPIPE");
		});
		const cached = createCachedChecker(checker, indexFile, batch);

		expect(() =>
			cached.getSymbolAtLocation(
				nullThrows(identifier, "Expected an identifier."),
			),
		).toThrow("write EPIPE");
		expect(spy).toHaveBeenCalledOnce();
	});

	it("looks up types one at a time when the prefetch fails", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, typeSpy } = fixture;
		const identifiers = collectReferences(indexFile);
		const expected = identifiers.map((node) => checker.getTypeAtLocation(node));
		const getTypeAtLocation = nullThrows(
			typeSpy.getMockImplementation(),
			"Expected the checker's implementation.",
		);
		typeSpy.mockClear();
		// The second lookup prefetches the file's types before asking alone.
		typeSpy
			.mockImplementationOnce(getTypeAtLocation)
			.mockImplementationOnce(() => {
				throw new Error("Prefetch failed.");
			});
		const cached = createCachedChecker(checker, indexFile, batch);

		expect(identifiers.map((node) => cached.getTypeAtLocation(node))).toEqual(
			expected,
		);
		expect(typeSpy).toHaveBeenCalledTimes(identifiers.length + 1);
	});
	it("looks up a declaration's name alone when it is asked about", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spy } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const declarationName = nullThrows(
			collectNodes(indexFile, [SyntaxKind.Identifier]).find(
				(node) => node.parent.kind === SyntaxKind.VariableDeclaration,
			),
			"Expected a variable declaration name.",
		);

		expect(cached.getSymbolAtLocation(declarationName)?.name).toBe("index");
		expect(spy).toHaveBeenCalledExactlyOnceWith(declarationName);
	});

	it("answers JSDoc tags for a file's symbols from one batch when a rule asks for one", () => {
		using fixture = createFixture();
		const { batch, batchSpy, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const symbols = collectReferences(indexFile)
			.map((node) => cached.getSymbolAtLocation(node))
			.filter((symbol) => symbol !== undefined);
		const expected = symbols.map((symbol) =>
			checker.getJsDocTagsOfSymbol(symbol),
		);
		spies.getJsDocTagsOfSymbol.mockClear();

		expect(symbols.map((symbol) => symbol.getJsDocTags(cached))).toEqual(
			expected,
		);
		expect(expected.flat().map(({ name }) => name)).toContain("deprecated");
		expect(spies.getJsDocTagsOfSymbol).not.toHaveBeenCalled();
		expect(batchSpy).toHaveBeenCalledOnce();
	});

	it("answers JSDoc tags one symbol at a time when the batch fails", () => {
		using fixture = createFixture();
		const { checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, () => {
			throw new Error("Batch failed.");
		});
		const symbols = collectReferences(indexFile)
			.map((node) => cached.getSymbolAtLocation(node))
			.filter((symbol) => symbol !== undefined);
		const expected = symbols.map((symbol) =>
			checker.getJsDocTagsOfSymbol(symbol),
		);
		spies.getJsDocTagsOfSymbol.mockClear();

		expect(symbols.map((symbol) => symbol.getJsDocTags(cached))).toEqual(
			expected,
		);
		expect(spies.getJsDocTagsOfSymbol).toHaveBeenCalledTimes(
			new Set(symbols).size,
		);
	});

	it("resolves a file's imports from one batch when a rule resolves one", () => {
		using fixture = createFixture();
		const { batch, batchSpy, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const importName = nullThrows(
			collectNodes(indexFile, [SyntaxKind.Identifier])[0],
			"Expected the imported name.",
		);
		const alias = nullThrows(
			cached.getSymbolAtLocation(importName),
			"Expected an alias symbol.",
		);

		expect(cached.getAliasedSymbol(alias)).toBe(
			checker.getAliasedSymbol(alias),
		);
		expect(cached.getImmediateAliasedSymbol(alias)).toBe(
			checker.getImmediateAliasedSymbol(alias),
		);
		expect(spies.getAliasedSymbol).toHaveBeenCalledOnce();
		expect(spies.getImmediateAliasedSymbol).toHaveBeenCalledOnce();
		expect(batchSpy).toHaveBeenCalledOnce();
	});

	it("resolves a file's call signatures and their parameter types in batches when a rule resolves one", () => {
		using fixture = createFixture();
		const { batch, batchSpy, checker, indexFile, signatureSpy, spies } =
			fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const calls = collectNodes(indexFile, [SyntaxKind.CallExpression]);
		const signatures = calls.map((call) => cached.getResolvedSignature(call));

		expect(signatureSpy).not.toHaveBeenCalled();

		const parameters = signatures.flatMap((signature) =>
			signature.getParameters(),
		);

		expect(parameters.map(({ name }) => name)).toContain("count");
		expect(
			parameters.map((parameter) =>
				checker.typeToString(cached.getTypeOfSymbol(parameter)),
			),
		).toEqual(
			parameters.map((parameter) =>
				checker.typeToString(checker.getTypeOfSymbol(parameter)),
			),
		);
		expect(spies.getTypeOfSymbol).toHaveBeenCalledTimes(parameters.length);
		expect(batchSpy).toHaveBeenCalledTimes(3);
	});

	it("answers apparent types, base constraints, and array checks from type flags when it can", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const typeOfFirst = (sourceFile: AST.SourceFile, kind: SyntaxKind) =>
			checker.getTypeAtLocation(
				nullThrows(
					collectNodes(sourceFile, [kind])[0],
					`Expected a ${SyntaxKind[kind]}.`,
				),
			);
		const arrayType = typeOfFirst(indexFile, SyntaxKind.ArrayLiteralExpression);
		const literalType = typeOfFirst(indexFile, SyntaxKind.NumericLiteral);
		const objectType = typeOfFirst(
			fixture.otherFile,
			SyntaxKind.ObjectLiteralExpression,
		);

		expect(cached.getApparentType(objectType)).toBe(objectType);
		expect(cached.getApparentType(literalType)).toBe(
			cached.getApparentType(checker.getNumberType()),
		);
		expect(spies.getApparentType).toHaveBeenCalledOnce();

		expect(cached.getBaseConstraintOfType(objectType)).toBeUndefined();
		expect(spies.getBaseConstraintOfType).not.toHaveBeenCalled();

		expect(cached.isArrayType(objectType)).toBe(false);
		expect(cached.isArrayType(arrayType)).toBe(true);
		expect(cached.isArrayType(arrayType)).toBe(true);
		expect(spies.isArrayType).toHaveBeenCalledOnce();
	});

	it("answers a symbol's type away from where it can be narrowed from one request per symbol", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const [firstCall, secondCall] = collectNodes(indexFile, [
			SyntaxKind.CallExpression,
		]);
		const symbol = nullThrows(
			cached.getSymbolAtLocation(
				nullThrows(collectReferences(indexFile)[0], "Expected a reference."),
			),
			"Expected a symbol.",
		);

		const types = [firstCall, secondCall].map((call) =>
			cached.getTypeOfSymbolAtLocation(
				symbol,
				nullThrows(call, "Expected a call."),
			),
		);

		expect(types[0]).toBe(types[1]);
		expect(checker.typeToString(nullThrows(types[0], "Expected a type."))).toBe(
			checker.typeToString(
				checker.getTypeOfSymbolAtLocation(
					symbol,
					nullThrows(firstCall, "Expected a call."),
				),
			),
		);
		expect(spies.getNonMissingTypeOfSymbol).toHaveBeenCalledOnce();
	});

	it("resolves an import one query at a time when the alias batch fails", () => {
		using fixture = createFixture();
		const { checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, () => {
			throw new Error("Batch failed.");
		});
		const alias = nullThrows(
			cached.getSymbolAtLocation(
				nullThrows(
					collectNodes(indexFile, [SyntaxKind.Identifier])[0],
					"Expected the imported name.",
				),
			),
			"Expected an alias symbol.",
		);

		const aliased = cached.getAliasedSymbol(alias);
		const immediate = cached.getImmediateAliasedSymbol(alias);

		expect(spies.getAliasedSymbol).toHaveBeenCalledOnce();
		expect(spies.getImmediateAliasedSymbol).toHaveBeenCalledOnce();
		expect(aliased).toBe(checker.getAliasedSymbol(alias));
		expect(immediate).toBe(checker.getImmediateAliasedSymbol(alias));
	});

	it("resolves a file's imports from one batch when a rule first asks for an immediate alias", () => {
		using fixture = createFixture();
		const { batch, batchSpy, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const alias = nullThrows(
			cached.getSymbolAtLocation(
				nullThrows(
					collectNodes(indexFile, [SyntaxKind.Identifier])[0],
					"Expected the imported name.",
				),
			),
			"Expected an alias symbol.",
		);

		const immediate = cached.getImmediateAliasedSymbol(alias);
		const aliased = cached.getAliasedSymbol(alias);

		expect(spies.getImmediateAliasedSymbol).not.toHaveBeenCalled();
		expect(spies.getAliasedSymbol).not.toHaveBeenCalled();
		expect(batchSpy).toHaveBeenCalledOnce();
		expect(immediate).toBe(checker.getImmediateAliasedSymbol(alias));
		expect(aliased).toBe(checker.getAliasedSymbol(alias));
	});

	it("does not batch parameter types when a file's resolved signatures have no parameters", () => {
		using fixture = createFixture(
			"export const doubled = () => 2;\nexport const call = doubled();\n",
		);
		const { batch, batchSpy, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const call = nullThrows(
			collectNodes(indexFile, [SyntaxKind.CallExpression])[0],
			"Expected a call.",
		);
		const callee = nullThrows(
			cached.getSymbolAtLocation(
				nullThrows(
					collectReferences(indexFile)[0],
					"Expected a reference to the callee.",
				),
			),
			"Expected the callee's symbol.",
		);

		cached.getResolvedSignature(call);
		const type = cached.getTypeOfSymbol(callee);

		expect(checker.typeToString(type)).toBe("() => number");
		// One batch for the file's signatures, and one for their parameter lists.
		expect(batchSpy).toHaveBeenCalledTimes(2);
		expect(spies.getTypeOfSymbol).toHaveBeenCalledOnce();
	});

	it("looks up parameter types one at a time when their batch fails", () => {
		using fixture = createFixture();
		const { batchSpy, checker, indexFile, session, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, (generators) => {
			batchSpy();
			// After the batches for the signatures and their parameter lists.
			if (batchSpy.mock.calls.length === 3) {
				throw new Error("Batch failed.");
			}
			return session.batch(generators);
		});
		const parameters = collectNodes(indexFile, [SyntaxKind.CallExpression])
			.map((call) => cached.getResolvedSignature(call))
			.flatMap((signature) => signature.getParameters());

		expect(
			parameters.map((parameter) =>
				checker.typeToString(cached.getTypeOfSymbol(parameter)),
			),
		).toEqual(["string", "number"]);
		expect(batchSpy).toHaveBeenCalledTimes(3);
		expect(spies.getTypeOfSymbol).toHaveBeenCalledTimes(parameters.length);
	});

	it("does not request types again when every expression in the file is already known", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, typeSpy } = fixture;
		const first = createCachedChecker(checker, indexFile, batch);
		for (const reference of collectReferences(indexFile)) {
			first.getTypeAtLocation(reference);
		}
		const declarationNames = collectNodes(indexFile, [
			SyntaxKind.Identifier,
		]).filter(
			(node) =>
				node.parent.kind === SyntaxKind.VariableDeclaration &&
				node.parent.name === node,
		);
		typeSpy.mockClear();
		const second = createCachedChecker(checker, indexFile, batch);

		for (const declarationName of declarationNames) {
			second.getTypeAtLocation(declarationName);
		}

		expect(typeSpy).toHaveBeenCalledTimes(declarationNames.length);
		expect(
			typeSpy.mock.calls.filter(([nodes]) => Array.isArray(nodes)),
		).toEqual([]);
	});

	it("never prefetches types when a file has too many expressions", () => {
		using fixture = createFixture(
			`export const values = [${"0, ".repeat(4001)}];\n`,
		);
		const { batch, checker, indexFile, typeSpy } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const literals = collectNodes(indexFile, [SyntaxKind.NumericLiteral]).slice(
			0,
			10,
		);

		for (const literal of literals) {
			cached.getTypeAtLocation(literal);
		}

		expect(typeSpy).toHaveBeenCalledTimes(literals.length);
		expect(
			typeSpy.mock.calls.filter(([nodes]) => Array.isArray(nodes)),
		).toEqual([]);
	});

	it("passes type lookups for several nodes through to the checker", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, typeSpy } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const references = collectReferences(indexFile);

		const types = cached.getTypeAtLocation(references);

		expect(typeSpy).toHaveBeenCalledExactlyOnceWith(references);
		expect(types.map((type) => checker.typeToString(type))).toEqual(
			references.map((node) =>
				checker.typeToString(checker.getTypeAtLocation(node)),
			),
		);
	});

	it("answers repeated property lookups on a type with the checker's property", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, otherFile } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const objectType = checker.getTypeAtLocation(
			nullThrows(
				collectNodes(otherFile, [SyntaxKind.ObjectLiteralExpression])[0],
				"Expected an object literal.",
			),
		);

		const property = cached.getPropertyOfType(objectType, "value");

		expect(property?.name).toBe("value");
		expect(cached.getPropertyOfType(objectType, "value")).toBe(property);
		expect(cached.getPropertyOfType(objectType, "missing")).toBeUndefined();
	});

	it("answers repeated type argument lookups from one request", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const arrayType = checker.getTypeAtLocation(
			nullThrows(
				collectNodes(indexFile, [SyntaxKind.ArrayLiteralExpression])[0],
				"Expected an array literal.",
			),
		) as TypeReference;

		const typeArguments = cached.getTypeArguments(arrayType);

		expect(typeArguments.map((type) => checker.typeToString(type))).toEqual([
			"number",
		]);
		expect(cached.getTypeArguments(arrayType)).toBe(typeArguments);
		expect(spies.getTypeArguments).toHaveBeenCalledOnce();
	});

	it("asks the checker for a symbol's type at a reference that names it", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const reference = nullThrows(
			collectReferences(indexFile).find(
				(node) =>
					node.kind === SyntaxKind.Identifier &&
					node.text === "index" &&
					node.parent.kind === SyntaxKind.BinaryExpression,
			),
			"Expected a reference to index.",
		);
		const symbol = nullThrows(
			cached.getSymbolAtLocation(reference),
			"Expected a symbol.",
		);

		cached.getTypeOfSymbolAtLocation(symbol, reference);

		expect(spies.getTypeOfSymbolAtLocation).toHaveBeenCalledExactlyOnceWith(
			symbol,
			reference,
		);
		expect(spies.getNonMissingTypeOfSymbol).not.toHaveBeenCalled();
	});

	it("asks the checker for a symbol's type at a private name", () => {
		using fixture = createFixture(
			"export class Counter {\n\t#count = 0;\n\tincrement(): void {\n\t\tthis.#count += 1;\n\t}\n}\n",
		);
		const { batch, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const privateName = nullThrows(
			collectNodes(indexFile, [SyntaxKind.PrivateIdentifier]).at(-1),
			"Expected a private name.",
		);
		const symbol = nullThrows(
			cached.getSymbolAtLocation(privateName),
			"Expected a symbol.",
		);

		cached.getTypeOfSymbolAtLocation(symbol, privateName);

		expect(spies.getTypeOfSymbolAtLocation).toHaveBeenCalledExactlyOnceWith(
			symbol,
			privateName,
		);
		expect(spies.getNonMissingTypeOfSymbol).not.toHaveBeenCalled();
	});

	it("answers a symbol's type at a source file without asking about the location", () => {
		using fixture = createFixture();
		const { batch, checker, indexFile, spies } = fixture;
		const cached = createCachedChecker(checker, indexFile, batch);
		const symbol = nullThrows(
			cached.getSymbolAtLocation(
				nullThrows(collectReferences(indexFile)[0], "Expected a reference."),
			),
			"Expected a symbol.",
		);

		const type = cached.getTypeOfSymbolAtLocation(symbol, indexFile);

		expect(checker.typeToString(type)).toBe(
			checker.typeToString(checker.getNonMissingTypeOfSymbol(symbol)),
		);
		expect(spies.getTypeOfSymbolAtLocation).not.toHaveBeenCalled();
	});
});

import * as tsutils from "ts-api-utils";
import ts, { SyntaxKind } from "typescript";

import type { Checker } from "@flint.fyi/typescript-language";

/**
 * How a type parameter's arguments must relate for two instantiations of its generic type to relate.
 * A type parameter used in several positions has several variances.
 */
export type Variance = "bivariant" | "contravariant" | "covariant";

export interface VarianceOptions {
	/** Whether mutable arrays and tuples relate their elements invariantly instead of covariantly. */
	invariantArrays: boolean;
	strictFunctionTypes: boolean;
	/** Whether method parameters are contravariant under `strictFunctionTypes` instead of bivariant. */
	strictMethodParameters: boolean;
}

interface VarianceWalk {
	checker: Checker;
	indexes: Map<ts.Type, number>;
	options: VarianceOptions;
	variances: Set<Variance>[];
	visited: Map<ts.Type, Set<string>>;
}

const maximumDepth = 8;

const variancesCache = new WeakMap<
	ts.Type,
	Map<string, readonly ReadonlySet<Variance>[]>
>();

/**
 * Returns the signature of a parameter type that TypeScript relates as a callback:
 * its parameters are then compared covariantly instead of contravariantly.
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts#L22266
 */
export function getCallbackSignature(
	type: ts.Type,
	checker: Checker,
): ts.Signature | undefined {
	const signatures = checker.getSignaturesOfType(
		checker.getNonNullableType(type),
		ts.SignatureKind.Call,
	);
	if (signatures.length !== 1) {
		return undefined;
	}

	// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- Length is 1.
	const signature = signatures[0]!;
	return checker.getTypePredicateOfSignature(signature) ? undefined : signature;
}

export function getOptionsKey(options: VarianceOptions): string {
	return [
		options.invariantArrays,
		options.strictFunctionTypes,
		options.strictMethodParameters,
	].join(",");
}

/**
 * Parameters are contravariant under `strictFunctionTypes`, as in TypeScript's `compareSignaturesRelated`.
 * TypeScript compares method and constructor parameters bivariantly for compatibility with existing code,
 * which lets a method such as `Map.prototype.set` store a readonly value where the original type expects a mutable one,
 * so `strictMethodParameters` makes them contravariant too.
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts#L22213
 */
export function getParameterVariance(
	signature: ts.Signature,
	inCallback: boolean,
	options: VarianceOptions,
): Variance {
	if (inCallback) {
		return "contravariant";
	}

	return options.strictFunctionTypes &&
		(options.strictMethodParameters || !isMethodLike(signature))
		? "contravariant"
		: "bivariant";
}

/**
 * Measures the variance of each of a generic type's type parameters from the positions it appears in.
 * TypeScript measures these internally and does not expose them.
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts#L24402
 */
export function getTypeParameterVariances(
	generic: ts.GenericType,
	checker: Checker,
	options: VarianceOptions,
): readonly ReadonlySet<Variance>[] {
	let variancesByOptions = variancesCache.get(generic);
	if (!variancesByOptions) {
		variancesByOptions = new Map();
		variancesCache.set(generic, variancesByOptions);
	}

	const optionsKey = getOptionsKey(options);
	const cached = variancesByOptions.get(optionsKey);
	if (cached) {
		return cached;
	}

	const typeParameters = generic.typeParameters ?? [];
	const variances = typeParameters.map(() => new Set<Variance>());

	// Recursive references to the generic see its variances as they are measured.
	variancesByOptions.set(optionsKey, variances);

	walkProperties(
		generic,
		"covariant",
		{
			checker,
			indexes: new Map(
				typeParameters.map((parameter, index) => [parameter, index]),
			),
			options,
			variances,
			visited: new Map(),
		},
		0,
	);

	return variances;
}

/**
 * Whether a type is a mutable `Array` or tuple, whose elements code holding it can replace.
 */
export function isMutableArrayOrTuple(
	type: ts.Type,
	checker: Checker,
): boolean {
	if (checker.isTupleType(type)) {
		return !type.target.readonly;
	}

	return checker.isArrayType(type) && type.target.symbol.name === "Array";
}

function combineVariances(outer: Variance, inner: Variance): Variance {
	if (outer === "bivariant" || inner === "bivariant") {
		return "bivariant";
	}

	return outer === inner ? "covariant" : "contravariant";
}

function walkProperties(
	type: ts.Type,
	variance: Variance,
	walk: VarianceWalk,
	depth: number,
): void {
	const { checker } = walk;

	for (const property of checker.getPropertiesOfType(type)) {
		walkType(checker.getTypeOfSymbol(property), variance, walk, depth + 1);
	}

	for (const indexInfo of checker.getIndexInfosOfType(type)) {
		walkType(indexInfo.type, variance, walk, depth + 1);
	}

	for (const kind of [ts.SignatureKind.Call, ts.SignatureKind.Construct]) {
		for (const signature of checker.getSignaturesOfType(type, kind)) {
			walkSignature(signature, variance, walk, depth + 1, false);
		}
	}
}

function walkSignature(
	signature: ts.Signature,
	variance: Variance,
	walk: VarianceWalk,
	depth: number,
	inCallback: boolean,
	returnVariance = variance,
): void {
	const { checker } = walk;
	const parameterVariance = combineVariances(
		variance,
		getParameterVariance(signature, inCallback, walk.options),
	);

	for (const parameter of signature.parameters) {
		const parameterType = checker.getTypeOfSymbol(parameter);
		const callback = inCallback
			? undefined
			: getCallbackSignature(parameterType, checker);

		if (callback) {
			const callbackVariance = combineVariances(variance, "contravariant");
			walkSignature(
				callback,
				callbackVariance,
				walk,
				depth + 1,
				true,
				parameterVariance === "bivariant" ? "bivariant" : callbackVariance,
			);
		} else {
			walkType(parameterType, parameterVariance, walk, depth + 1);
		}
	}

	walkType(signature.getReturnType(), returnVariance, walk, depth + 1);
}

function walkType(
	type: ts.Type,
	variance: Variance,
	walk: VarianceWalk,
	depth: number,
): void {
	if (depth > maximumDepth) {
		return;
	}

	let visitedVariances = walk.visited.get(type);
	if (visitedVariances?.has(variance)) {
		return;
	}
	visitedVariances ??= new Set();
	visitedVariances.add(variance);
	walk.visited.set(type, visitedVariances);

	const index = walk.indexes.get(type);
	if (index !== undefined) {
		walk.variances[index]?.add(variance);
		return;
	}

	if (tsutils.isUnionOrIntersectionType(type)) {
		for (const constituent of type.types) {
			walkType(constituent, variance, walk, depth);
		}
		return;
	}

	if (!tsutils.isObjectType(type)) {
		return;
	}

	const { checker } = walk;
	if (tsutils.isTypeReference(type) && type.target !== type) {
		const { target } = type;
		const typeArguments = checker.getTypeArguments(type);
		const argumentVariances =
			checker.isArrayType(type) || checker.isTupleType(type)
				? typeArguments.map(
						() =>
							new Set<Variance>(
								walk.options.invariantArrays &&
									isMutableArrayOrTuple(type, checker)
									? ["contravariant", "covariant"]
									: ["covariant"],
							),
					)
				: getTypeParameterVariances(target, checker, walk.options);

		for (const [argumentIndex, typeArgument] of typeArguments.entries()) {
			for (const argumentVariance of argumentVariances[argumentIndex] ?? []) {
				walkType(
					typeArgument,
					combineVariances(variance, argumentVariance),
					walk,
					depth + 1,
				);
			}
		}
		return;
	}

	walkProperties(type, variance, walk, depth);
}

/**
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts#L22213
 */
function isMethodLike(signature: ts.Signature): boolean {
	switch (signature.declaration?.kind) {
		case SyntaxKind.Constructor:
		case SyntaxKind.MethodDeclaration:
		case SyntaxKind.MethodSignature:
			return true;
		default:
			return false;
	}
}

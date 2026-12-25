import * as tsutils from "ts-api-utils";
import ts, { SyntaxKind } from "typescript";

import type { Checker } from "@flint.fyi/typescript-language";

import {
	getCallbackSignature,
	getOptionsKey,
	getParameterVariance,
	getTypeParameterVariances,
	isMutableArrayOrTuple,
	type Variance,
	type VarianceOptions,
} from "./getTypeParameterVariances.ts";

export interface ReadonlyIndexSignatureViolation extends ViolationBase {
	keyType: ts.Type;
	kind: "indexSignature";
}

export interface ReadonlyMappedTypeViolation extends ViolationBase {
	kind: "mappedType";
}

export interface ReadonlyPropertyViolation extends ViolationBase {
	kind: "property";
	property: ts.Symbol;
}

/**
 * Where a source type would fail TypeScript's proposed `--enforceReadonly` relation with a target type.
 * @see https://github.com/microsoft/TypeScript/pull/58296
 */
export type ReadonlyViolation =
	| ReadonlyIndexSignatureViolation
	| ReadonlyMappedTypeViolation
	| ReadonlyPropertyViolation;

export interface ReadonlyViolationOptions extends VarianceOptions {
	/** Whether to skip call and construct signatures of the outermost types, as for a class's static side. */
	ignoreSignatures?: boolean;
}

interface ComparisonState extends ReadonlyViolationOptions {
	checker: Checker;
	/** Stack index of the lowest in-progress comparison that the current comparison assumed has no violation. */
	lowestAssumption: number;
	/** Comparisons still in progress, by their stack index. */
	pending: Map<ts.Type, Map<ts.Type, number>>;
	/** Results that rely on assumptions about comparisons outside them, valid only within this call. */
	provisionalResults: Results;
	/** Results that hold for any later comparison with the same checker and options. */
	results: Results;
	stackSize: number;
}

/** Comparison results by source then target, with `false` for no violation. */
type Results = Map<ts.Type, Map<ts.Type, false | ReadonlyViolation>>;

interface ViolationBase {
	/** Names of the properties leading from the outermost types to the violation. */
	path: string[];
	source: ts.Type;
	target: ts.Type;
}

/**
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts#L6105
 */
const checkFlagsReadonly = 1 << 3;

/**
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts#L5517
 */
const contextFlagsIgnoreNodeInferences = 1 << 2;

const maximumDepth = 8;

/** Types with no members of their own beyond those of their apparent wrapper types. */
const primitiveTypeFlags =
	ts.TypeFlags.BigIntLike |
	ts.TypeFlags.BooleanLike |
	ts.TypeFlags.EnumLike |
	ts.TypeFlags.ESSymbolLike |
	ts.TypeFlags.Null |
	ts.TypeFlags.NumberLike |
	ts.TypeFlags.StringLike |
	ts.TypeFlags.VoidLike;

/** Types that can hold readonly properties, index signatures, or mapped type modifiers. */
const structuredTypeFlags =
	ts.TypeFlags.Object |
	ts.TypeFlags.TypeParameter |
	ts.TypeFlags.UnionOrIntersection;

const sharedResults = new WeakMap<Checker, Map<string, Results>>();

/**
 * Finds a readonly property, index signature, or mapped type modifier in a source type
 * that would become mutable through a target type the source is already assignable to.
 */
export function getReadonlyViolation(
	source: ts.Type,
	target: ts.Type,
	checker: Checker,
	options: ReadonlyViolationOptions,
): ReadonlyViolation | undefined {
	return compareTypes(
		source,
		target,
		{
			...options,
			checker,
			lowestAssumption: Infinity,
			pending: new Map(),
			provisionalResults: new Map(),
			results: options.ignoreSignatures
				? new Map<ts.Type, Map<ts.Type, false | ReadonlyViolation>>()
				: getSharedResults(checker, options),
			stackSize: 0,
		},
		0,
	);
}

/**
 * Mirrors TypeScript's internal `isReadonlySymbol`.
 * TypeScript 7.1 exposes it as `checker.isReadonlySymbol`.
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts#L36094
 */
function compareBivariantTypes(
	source: ts.Type,
	target: ts.Type,
	state: ComparisonState,
	depth: number,
): ReadonlyViolation | undefined {
	const forward = state.checker.isTypeAssignableTo(source, target)
		? compareTypes(source, target, state, depth)
		: false;
	if (forward === undefined) {
		return undefined;
	}

	const backward = state.checker.isTypeAssignableTo(target, source)
		? compareTypes(target, source, state, depth)
		: false;
	if (backward === undefined) {
		return undefined;
	}

	return forward || backward || undefined;
}

function compareIndexSignatures(
	source: ts.Type,
	target: ts.Type,
	state: ComparisonState,
	depth: number,
): ReadonlyViolation | undefined {
	const { checker } = state;

	for (const targetInfo of checker.getIndexInfosOfType(target)) {
		const sourceInfo = getApplicableIndexInfo(
			source,
			targetInfo.keyType,
			checker,
		);

		if (!sourceInfo) {
			for (const sourceProperty of checker.getPropertiesOfType(source)) {
				if (!isPropertyApplicableToIndex(sourceProperty, targetInfo.keyType)) {
					continue;
				}

				const violation = compareTypes(
					checker.getTypeOfSymbol(sourceProperty),
					targetInfo.type,
					state,
					depth + 1,
				);
				if (violation) {
					return violation;
				}
			}
			continue;
		}

		if (sourceInfo.isReadonly && !targetInfo.isReadonly) {
			return {
				keyType: targetInfo.keyType,
				kind: "indexSignature",
				path: [],
				source,
				target,
			};
		}

		const violation = compareTypes(
			sourceInfo.type,
			targetInfo.type,
			state,
			depth + 1,
		);
		if (violation) {
			return violation;
		}
	}

	return undefined;
}

function compareProperties(
	source: ts.Type,
	target: ts.Type,
	state: ComparisonState,
	depth: number,
): ReadonlyViolation | undefined {
	const { checker } = state;

	for (const targetProperty of checker.getPropertiesOfType(target)) {
		const sourceProperty = tsutils.getPropertyOfType(
			source,
			targetProperty.escapedName,
		);
		if (!sourceProperty) {
			continue;
		}

		if (
			!(targetProperty.flags & ts.SymbolFlags.Method) &&
			!isReadonlySymbol(targetProperty) &&
			isReadonlySourceProperty(source, sourceProperty, checker)
		) {
			return {
				kind: "property",
				path: [],
				property: targetProperty,
				source,
				target,
			};
		}

		const violation = compareTypes(
			checker.getTypeOfSymbol(sourceProperty),
			checker.getTypeOfSymbol(targetProperty),
			state,
			depth + 1,
		);
		if (violation) {
			return {
				...violation,
				path: [targetProperty.name, ...violation.path],
			};
		}
	}

	return undefined;
}

function compareWithVariance(
	source: ts.Type,
	target: ts.Type,
	variance: Variance,
	state: ComparisonState,
	depth: number,
): ReadonlyViolation | undefined {
	switch (variance) {
		case "bivariant":
			return compareBivariantTypes(source, target, state, depth);
		case "contravariant":
			return compareTypes(target, source, state, depth);
		case "covariant":
			return compareTypes(source, target, state, depth);
	}
}

function isReadonlySymbol(symbol: ts.Symbol): boolean {
	const checkFlags = getCheckFlags(symbol);
	if (checkFlags & checkFlagsReadonly) {
		return true;
	}

	if (symbol.flags & ts.SymbolFlags.Property && symbol.valueDeclaration) {
		return !!(
			ts.getCombinedModifierFlags(symbol.valueDeclaration) &
			ts.ModifierFlags.Readonly
		);
	}

	if (symbol.flags & ts.SymbolFlags.Variable && symbol.valueDeclaration) {
		return !!(
			ts.getCombinedNodeFlags(symbol.valueDeclaration) & ts.NodeFlags.Constant
		);
	}

	return (
		(!!(symbol.flags & ts.SymbolFlags.Accessor) &&
			!(symbol.flags & ts.SymbolFlags.SetAccessor)) ||
		!!(symbol.flags & ts.SymbolFlags.EnumMember)
	);
}

/**
 * Mirrors TypeScript's `compareSignaturesRelated`.
 * Callback parameters are covariant, and parameters TypeScript compares bivariantly
 * also make callback return types bivariant.
 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/checker.ts#L22213
 */
function compareSignatures(
	source: ts.Signature,
	target: ts.Signature,
	state: ComparisonState,
	depth: number,
	inCallback: boolean,
	bivariantReturn = false,
): ReadonlyViolation | undefined {
	const { checker } = state;
	const parameterVariance = getParameterVariance(target, inCallback, state);
	const parameterCount = Math.min(
		source.parameters.length,
		target.parameters.length,
	);

	for (let index = 0; index < parameterCount; index += 1) {
		// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- Within both lengths.
		const sourceParameter = source.parameters[index]!;
		// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- Within both lengths.
		const targetParameter = target.parameters[index]!;
		if (isRestParameter(sourceParameter) !== isRestParameter(targetParameter)) {
			continue;
		}

		const sourceType = checker.getTypeOfSymbol(sourceParameter);
		const targetType = checker.getTypeOfSymbol(targetParameter);
		if (sourceType === targetType) {
			continue;
		}

		const sourceCallback = inCallback
			? undefined
			: getCallbackSignature(sourceType, checker);
		const targetCallback = inCallback
			? undefined
			: getCallbackSignature(targetType, checker);

		const violation =
			sourceCallback &&
			targetCallback &&
			isNullable(sourceType) === isNullable(targetType)
				? compareSignatures(
						targetCallback,
						sourceCallback,
						state,
						depth + 1,
						true,
						parameterVariance === "bivariant",
					)
				: compareWithVariance(
						sourceType,
						targetType,
						parameterVariance,
						state,
						depth + 1,
					);
		if (violation) {
			return violation;
		}
	}

	return (bivariantReturn ? compareBivariantTypes : compareTypes)(
		source.getReturnType(),
		target.getReturnType(),
		state,
		depth + 1,
	);
}

function compareStructures(
	source: ts.Type,
	target: ts.Type,
	state: ComparisonState,
	depth: number,
): ReadonlyViolation | undefined {
	const violation =
		compareProperties(source, target, state, depth) ??
		compareIndexSignatures(source, target, state, depth);
	if (violation || (depth === 0 && state.ignoreSignatures)) {
		return violation;
	}

	for (const kind of [ts.SignatureKind.Call, ts.SignatureKind.Construct]) {
		const sourceSignatures = state.checker.getSignaturesOfType(source, kind);
		const targetSignatures = state.checker.getSignaturesOfType(target, kind);
		if (sourceSignatures.length !== 1 || targetSignatures.length !== 1) {
			continue;
		}

		const signatureViolation = compareSignatures(
			// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- Length is 1.
			sourceSignatures[0]!,
			// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- Length is 1.
			targetSignatures[0]!,
			state,
			depth,
			false,
		);
		if (signatureViolation) {
			return signatureViolation;
		}
	}

	return undefined;
}

/**
 * Relates instantiations of the same generic type through their type arguments, as TypeScript does.
 * @returns `false` when the types are not comparable this way.
 */
function compareTypeReferences(
	source: ts.Type,
	target: ts.Type,
	state: ComparisonState,
	depth: number,
): false | ReadonlyViolation | undefined {
	const { checker } = state;

	if (
		(checker.isArrayType(source) || checker.isTupleType(source)) &&
		(checker.isArrayType(target) || checker.isTupleType(target))
	) {
		// Code holding a fresh array literal's type cannot read elements written through the target.
		const invariant =
			state.invariantArrays &&
			isMutableArrayOrTuple(target, checker) &&
			!tsutils.isObjectFlagSet(source, ts.ObjectFlags.ArrayLiteral);
		const targetElements = checker.getTypeArguments(target);
		for (const [index, sourceElement] of checker
			.getTypeArguments(source)
			.entries()) {
			const targetElement =
				targetElements[Math.min(index, targetElements.length - 1)];
			if (!targetElement) {
				continue;
			}

			const violation =
				compareTypes(sourceElement, targetElement, state, depth + 1) ??
				(invariant && checker.isTypeAssignableTo(targetElement, sourceElement)
					? compareTypes(targetElement, sourceElement, state, depth + 1)
					: undefined);
			if (violation) {
				return violation;
			}
		}
		return undefined;
	}

	if (
		!tsutils.isTypeReference(source) ||
		!tsutils.isTypeReference(target) ||
		source.target !== target.target ||
		source.target === source
	) {
		return false;
	}

	const targetArguments = checker.getTypeArguments(target);
	let variances: readonly ReadonlySet<Variance>[] | undefined;

	for (const [index, sourceArgument] of checker
		.getTypeArguments(source)
		.entries()) {
		const targetArgument = targetArguments[index];
		if (!targetArgument) {
			continue;
		}

		// Measuring variance walks the whole generic type, so it waits until an argument differs in readonly-ness.
		const forward = compareTypes(
			sourceArgument,
			targetArgument,
			state,
			depth + 1,
		);
		const backward = compareTypes(
			targetArgument,
			sourceArgument,
			state,
			depth + 1,
		);
		if (!forward && !backward) {
			continue;
		}

		variances ??= getTypeParameterVariances(source.target, checker, state);

		for (const variance of variances[index] ?? []) {
			const violation = compareWithVariance(
				sourceArgument,
				targetArgument,
				variance,
				state,
				depth + 1,
			);
			if (violation) {
				return violation;
			}
		}
	}

	return undefined;
}

function compareTypes(
	source: ts.Type,
	target: ts.Type,
	state: ComparisonState,
	depth: number,
): ReadonlyViolation | undefined {
	if (depth > maximumDepth) {
		state.lowestAssumption = -1;
		return undefined;
	}

	if (
		source === target ||
		source.flags &
			(ts.TypeFlags.Any |
				ts.TypeFlags.Unknown |
				ts.TypeFlags.Never |
				ts.TypeFlags.Null |
				ts.TypeFlags.Undefined |
				ts.TypeFlags.Void) ||
		!(target.flags & structuredTypeFlags)
	) {
		return undefined;
	}

	const known =
		state.results.get(source)?.get(target) ??
		state.provisionalResults.get(source)?.get(target);
	if (known !== undefined) {
		return known || undefined;
	}

	const pendingTargets = getOrCreateMap(state.pending, source);
	const pendingIndex = pendingTargets.get(target);
	if (pendingIndex !== undefined) {
		state.lowestAssumption = Math.min(state.lowestAssumption, pendingIndex);
		return undefined;
	}

	const index = state.stackSize++;
	const outerAssumption = state.lowestAssumption;
	state.lowestAssumption = Infinity;
	pendingTargets.set(target, index);

	const violation = compareTypesWorker(source, target, state, depth);

	pendingTargets.delete(target);
	state.stackSize -= 1;

	// Assumptions only hide violations, so a found violation always holds.
	const settled = !!violation || state.lowestAssumption >= index;
	getOrCreateMap(
		settled ? state.results : state.provisionalResults,
		source,
	).set(target, violation ?? false);
	state.lowestAssumption = Math.min(
		outerAssumption,
		settled ? Infinity : state.lowestAssumption,
	);

	return violation;
}

function compareTypesWorker(
	source: ts.Type,
	target: ts.Type,
	state: ComparisonState,
	depth: number,
): ReadonlyViolation | undefined {
	const { checker } = state;

	if (tsutils.isUnionType(source)) {
		for (const constituent of source.types) {
			const violation = compareTypes(constituent, target, state, depth);
			if (violation) {
				return violation;
			}
		}
		return undefined;
	}

	if (tsutils.isUnionType(target)) {
		const structuredConstituents = target.types.filter(
			(constituent) => constituent.flags & structuredTypeFlags,
		);

		// The source is assignable to the union, so when every other constituent is primitive,
		// such as in `T | undefined`, a non-primitive source is assignable to the one structured constituent.
		const [onlyStructured] = structuredConstituents;
		if (
			structuredConstituents.length === 1 &&
			onlyStructured &&
			!(source.flags & primitiveTypeFlags) &&
			target.types.every(
				(constituent) =>
					constituent === onlyStructured ||
					constituent.flags & primitiveTypeFlags,
			)
		) {
			return compareTypes(source, onlyStructured, state, depth);
		}

		if (target.types.includes(source)) {
			return undefined;
		}

		let firstViolation: ReadonlyViolation | undefined;
		for (const constituent of target.types) {
			if (!checker.isTypeAssignableTo(source, constituent)) {
				continue;
			}

			const violation = compareTypes(source, constituent, state, depth);
			if (!violation) {
				return undefined;
			}
			firstViolation ??= violation;
		}
		return firstViolation;
	}

	if (tsutils.isIntersectionType(target)) {
		for (const constituent of target.types) {
			const violation = compareTypes(source, constituent, state, depth);
			if (violation) {
				return violation;
			}
		}
		return undefined;
	}

	const sourceMappedType = getGenericMappedType(source, checker);
	const targetMappedType = getGenericMappedType(target, checker);

	if (targetMappedType) {
		const violates = sourceMappedType
			? getReadonlyRank(sourceMappedType, checker) >
				getReadonlyRank(targetMappedType, checker)
			: getReadonlyModifier(targetMappedType) < 0;
		return violates
			? { kind: "mappedType", path: [], source, target }
			: undefined;
	}

	if (target.flags & ts.TypeFlags.TypeParameter) {
		return sourceMappedType && getReadonlyModifier(sourceMappedType) > 0
			? { kind: "mappedType", path: [], source, target }
			: undefined;
	}

	if (source.flags & ts.TypeFlags.Instantiable) {
		const constraint = checker.getBaseConstraintOfType(source);
		return constraint && constraint !== source
			? compareTypes(constraint, target, state, depth)
			: undefined;
	}

	const referenceViolation = compareTypeReferences(
		source,
		target,
		state,
		depth,
	);
	if (referenceViolation !== false) {
		return referenceViolation;
	}

	if (tsutils.isIntersectionType(source)) {
		for (const constituent of source.types) {
			if (
				checker.isTypeAssignableTo(constituent, target) &&
				!compareTypes(constituent, target, state, depth)
			) {
				return undefined;
			}
		}
	}

	return compareStructures(
		checker.getApparentType(source),
		target,
		state,
		depth,
	);
}

function getApplicableIndexInfo(
	type: ts.Type,
	keyType: ts.Type,
	checker: Checker,
): ts.IndexInfo | undefined {
	const infos = checker.getIndexInfosOfType(type);
	return (
		infos.find((info) => info.keyType === keyType) ??
		infos.find(
			(info) =>
				checker.isTypeAssignableTo(keyType, info.keyType) ||
				(!!(info.keyType.flags & ts.TypeFlags.String) &&
					!!(keyType.flags & ts.TypeFlags.NumberLike)),
		)
	);
}

function getCheckFlags(symbol: ts.Symbol): number {
	return symbol.flags & ts.SymbolFlags.Transient
		? (symbol.links?.checkFlags ?? 0)
		: 0;
}

function getOrCreateMap<Key, Value>(
	map: Map<Key, Map<ts.Type, Value>>,
	key: Key,
): Map<ts.Type, Value> {
	let value = map.get(key);
	if (!value) {
		value = new Map();
		map.set(key, value);
	}
	return value;
}

function getSharedResults(checker: Checker, options: VarianceOptions): Results {
	let resultsByOption = sharedResults.get(checker);
	if (!resultsByOption) {
		resultsByOption = new Map();
		sharedResults.set(checker, resultsByOption);
	}

	return getOrCreateMap(resultsByOption, getOptionsKey(options));
}

/**
 * Generic mapped types, such as `Readonly<T>`, have their modifiers applied lazily.
 * TypeScript 7.1 exposes the constraint as `MappedType.getConstraintType()`.
 */
function getGenericMappedType(
	type: ts.Type,
	checker: Checker,
): ts.MappedType | undefined {
	if (
		!tsutils.isObjectType(type) ||
		!tsutils.isObjectFlagSet(type, ts.ObjectFlags.Mapped)
	) {
		return undefined;
	}

	// Resolving members populates the mapped type's constraint and modifiers types.
	checker.getPropertiesOfType(type);

	const mappedType = type as ts.MappedType;
	return mappedType.constraintType &&
		tsutils
			.typeConstituents(mappedType.constraintType)
			.some((constituent) => constituent.flags & ts.TypeFlags.Instantiable)
		? mappedType
		: undefined;
}

/**
 * @returns -1 for `-readonly`, 1 for `readonly` or `+readonly`, and 0 otherwise.
 */
function getReadonlyModifier(type: ts.MappedType): number {
	const token = type.declaration.readonlyToken;
	if (!token) {
		return 0;
	}

	return token.kind === SyntaxKind.MinusToken ? -1 : 1;
}

/**
 * Mirrors the PR's `getMappedTypeModifiersRank`: a homomorphic mapped type without
 * its own `readonly` modifier takes the modifier of the type it maps over.
 */
function getReadonlyRank(type: ts.Type, checker: Checker): number {
	if (tsutils.isIntersectionType(type)) {
		const [first, ...rest] = type.types.map((constituent) =>
			getReadonlyRank(constituent, checker),
		);
		return rest.every((rank) => rank === first) ? (first ?? 0) : 0;
	}

	if (
		!tsutils.isObjectType(type) ||
		!tsutils.isObjectFlagSet(type, ts.ObjectFlags.Mapped)
	) {
		return 0;
	}

	checker.getPropertiesOfType(type);

	const mappedType = type as ts.MappedType;
	const modifier = getReadonlyModifier(mappedType);
	if (modifier || !mappedType.modifiersType) {
		return modifier;
	}

	return getReadonlyRank(mappedType.modifiersType, checker);
}

function isContextualPropertyMutable(
	contextualType: ts.Type,
	name: ts.__String,
	checker: Checker,
): boolean {
	return tsutils.unionConstituents(contextualType).some((constituent) => {
		const apparentType = checker.getApparentType(constituent);
		const property = tsutils.getPropertyOfType(apparentType, name);
		if (property) {
			return !isReadonlySymbol(property);
		}

		const indexInfo =
			(tsutils.isNumericPropertyName(name)
				? checker.getIndexInfoOfType(apparentType, ts.IndexKind.Number)
				: undefined) ??
			checker.getIndexInfoOfType(apparentType, ts.IndexKind.String);
		return !!indexInfo && !indexInfo.isReadonly;
	});
}

function isNullable(type: ts.Type): boolean {
	return tsutils
		.unionConstituents(type)
		.some((constituent) =>
			tsutils.isTypeFlagSet(
				constituent,
				ts.TypeFlags.Null | ts.TypeFlags.Undefined | ts.TypeFlags.Void,
			),
		);
}

function isPropertyApplicableToIndex(
	property: ts.Symbol,
	keyType: ts.Type,
): boolean {
	if (property.escapedName.toString().startsWith("__@")) {
		return !!(keyType.flags & ts.TypeFlags.ESSymbolLike);
	}

	return (
		!!(keyType.flags & ts.TypeFlags.String) ||
		(!!(keyType.flags & ts.TypeFlags.Number) &&
			tsutils.isNumericPropertyName(property.name))
	);
}

/**
 * Intersection properties are readonly only when every constituent's property is,
 * so each constituent's property is judged on its own.
 */
function isReadonlySourceProperty(
	source: ts.Type,
	property: ts.Symbol,
	checker: Checker,
): boolean {
	if (!tsutils.isIntersectionType(source)) {
		return isReadonlySourceSymbol(property, checker);
	}

	return source.types.every((constituent) => {
		const constituentProperty = tsutils.getPropertyOfType(
			checker.getApparentType(constituent),
			property.escapedName,
		);
		return (
			!constituentProperty ||
			isReadonlySourceSymbol(constituentProperty, checker)
		);
	});
}

/**
 * Object literal properties in a const context, such as `{ value: 1 } as const`,
 * stay mutable when their contextual type declares them as mutable.
 * @see https://github.com/microsoft/TypeScript/pull/58296
 */
function isReadonlySourceSymbol(
	property: ts.Symbol,
	checker: Checker,
): boolean {
	if (!isReadonlySymbol(property)) {
		return false;
	}

	const checkFlags = getCheckFlags(property);
	const declaration = property.valueDeclaration;
	if (
		!(checkFlags & checkFlagsReadonly) ||
		!declaration ||
		!(
			declaration.kind === SyntaxKind.MethodDeclaration ||
			declaration.kind === SyntaxKind.PropertyAssignment ||
			declaration.kind === SyntaxKind.ShorthandPropertyAssignment
		) ||
		declaration.parent.kind !== SyntaxKind.ObjectLiteralExpression
	) {
		return true;
	}

	// TypeScript 7.1 does not yet expose context flags; speculative typing APIs are the path there.
	const contextualType = checker.getContextualType(
		declaration.parent as ts.ObjectLiteralExpression,
		contextFlagsIgnoreNodeInferences,
	);

	return (
		!contextualType ||
		!isContextualPropertyMutable(contextualType, property.escapedName, checker)
	);
}

function isRestParameter(parameter: ts.Symbol): boolean {
	const declaration = parameter.valueDeclaration;
	return (
		declaration?.kind === SyntaxKind.Parameter &&
		!!(declaration as ts.ParameterDeclaration).dotDotDotToken
	);
}

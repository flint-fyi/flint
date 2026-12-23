export type { TypeScriptContentMapperRegistration } from "./contentMappers.ts";
export {
	convertTypeScriptDiagnosticToLanguageReport,
	type TSDiagnostic,
} from "./convertTypeScriptDiagnosticToLanguageReport.ts";
export { createContentMapperRegistrar } from "./createContentMapperRegistrar.ts";
export {
	createNodeVisitorsForFile,
	type NodeVisitorsForFile,
	type NodeVisitorSubscriptions,
	runNodeVisitorSubscriptions,
} from "./createNodeVisitorsForFile.ts";
export {
	extractDirectivesFromTypeScriptFile,
	type ExtractedDirective,
} from "./directives/parseDirectivesFromTypeScriptFile.ts";
export { getTSNodeRange } from "./getTSNodeRange.ts";
export {
	throwUnknownLanguageExtension,
	typescriptLanguage,
} from "./language.ts";
export type { TypeScriptNodesByName, TypeScriptNodeVisitors } from "./nodes.ts";
export { NodeSyntaxKinds } from "./nodeSyntaxKinds.ts";
export {
	type FunctionWithParameters,
	getScopeManager,
	type Scope,
	type ScopeDefinition,
	type ScopeDefinitionKind,
	type ScopeManager,
	type ScopeReference,
	type ScopeVariable,
} from "./scope/scopeManager.ts";
export type * as AST from "./types/ast.ts";
export type { Checker } from "./types/checker.ts";
export type { TypeScriptFileServices } from "./types/services.ts";
export {
	registerTypeScriptTransport,
	type TypeScriptTransportContext,
	type TypeScriptTransportFactory,
} from "./typeScriptTransport.ts";
export { collectComments, type Comment } from "./utils/collectComments.ts";
export { createRuleTesterTSConfig } from "./utils/createRuleTesterTSConfig.ts";
export { createScanner } from "./utils/createScanner.ts";
export { declarationIncludesGlobal } from "./utils/declarationIncludesGlobal.ts";
export { findTokenInRange, type TokenRange } from "./utils/findTokenInRange.ts";
export { forEachChild } from "./utils/forEachChild.ts";
export { getDeclarationsIfGlobal } from "./utils/getDeclarationsIfGlobal.ts";
export { getFirstTokenInRange } from "./utils/getFirstTokenInRange.ts";
export { getModifyingReferences } from "./utils/getModifyingReferences.ts";
export {
	getStaticNumberValue,
	getStaticStringValue,
	getStaticValue,
	type StaticValue,
} from "./utils/getStaticValue.ts";
export { getTypeProperty } from "./utils/getTypeProperty.ts";
export { hasSameTokens } from "./utils/hasSameTokens.ts";
export {
	type BuiltInArrayMethodNode,
	isBuiltinArrayMethod,
} from "./utils/isBuiltinArrayMethod.ts";
export { isFunction } from "./utils/isFunction.ts";
export { isFunctionScopeBoundary } from "./utils/isFunctionScopeBoundary.ts";
export { isGlobalDeclaration } from "./utils/isGlobalDeclaration.ts";
export { isGlobalDeclarationOfName } from "./utils/isGlobalDeclarationOfName.ts";
export { isGlobalVariable } from "./utils/isGlobalVariable.ts";
export { isInlineArrayCreation } from "./utils/isInlineArrayCreation.ts";
export { isStaticString, type StaticString } from "./utils/isStaticString.ts";
export {
	isStringRawNoSubstitution,
	type StringRawNoSubstitution,
} from "./utils/isStringRawNoSubstitution.ts";
export { resolveDeclarations } from "./utils/resolveDeclarations.ts";
export { unwrapParenthesizedNode } from "./utils/unwrapParenthesizedNode.ts";
export { unwrapParentParenthesizedExpressions } from "./utils/unwrapParentParenthesizedExpressions.ts";

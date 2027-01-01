import * as ts from "typescript";

import type { CharacterReportRange } from "@flint.fyi/core";

const declarationKinds = new Set([
	ts.SyntaxKind.ClassDeclaration,
	ts.SyntaxKind.ClassExpression,
	ts.SyntaxKind.EnumDeclaration,
	ts.SyntaxKind.EnumMember,
	ts.SyntaxKind.FunctionDeclaration,
	ts.SyntaxKind.FunctionExpression,
	ts.SyntaxKind.GetAccessor,
	ts.SyntaxKind.ImportClause,
	ts.SyntaxKind.ImportEqualsDeclaration,
	ts.SyntaxKind.InterfaceDeclaration,
	ts.SyntaxKind.LabeledStatement,
	ts.SyntaxKind.MethodDeclaration,
	ts.SyntaxKind.MethodSignature,
	ts.SyntaxKind.ModuleDeclaration,
	ts.SyntaxKind.NamespaceImport,
	ts.SyntaxKind.Parameter,
	ts.SyntaxKind.PropertyAssignment,
	ts.SyntaxKind.PropertyDeclaration,
	ts.SyntaxKind.PropertySignature,
	ts.SyntaxKind.SetAccessor,
	ts.SyntaxKind.TypeAliasDeclaration,
	ts.SyntaxKind.TypeParameter,
	ts.SyntaxKind.VariableDeclaration,
]);

export function getSpellCheckRanges(
	sourceFile: ts.SourceFile,
): CharacterReportRange[] {
	const text = sourceFile.text;
	const commentRanges = new Map<number, CharacterReportRange>();
	const ranges: CharacterReportRange[] = [];

	function addComments(comments: ts.CommentRange[] = []): void {
		for (const comment of comments) {
			commentRanges.set(comment.pos, { begin: comment.pos, end: comment.end });
		}
	}

	function visit(node: ts.Node): void {
		addComments(ts.getLeadingCommentRanges(text, node.pos));
		addComments(ts.getTrailingCommentRanges(text, node.end));

		if (isSpellCheckable(node)) {
			ranges.push({ begin: node.getStart(sourceFile), end: node.end });
		}

		for (const child of node.getChildren(sourceFile)) {
			visit(child);
		}
	}

	visit(sourceFile);

	return [...ranges, ...commentRanges.values()].toSorted(
		(a, b) => a.begin - b.begin,
	);
}

function isDeclaredName(node: ts.Identifier | ts.PrivateIdentifier): boolean {
	const { parent } = node;
	if (ts.getNameOfDeclaration(parent as ts.Declaration) !== node) {
		return false;
	}

	// These names come from the module or object they're taken from, unless renamed.
	if (
		ts.isBindingElement(parent) ||
		ts.isExportSpecifier(parent) ||
		ts.isImportSpecifier(parent)
	) {
		return parent.propertyName !== undefined;
	}

	return declarationKinds.has(parent.kind);
}

function isModuleSpecifier(node: ts.StringLiteral): boolean {
	const { parent } = node;
	return (
		(ts.isExportDeclaration(parent) || ts.isImportDeclaration(parent)) &&
		parent.moduleSpecifier === node
	);
}

function isSpellCheckable(node: ts.Node): boolean {
	if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) {
		return isDeclaredName(node);
	}

	if (ts.isStringLiteral(node)) {
		return !isModuleSpecifier(node);
	}

	return (
		ts.isJsxText(node) ||
		ts.isNoSubstitutionTemplateLiteral(node) ||
		ts.isTemplateHead(node) ||
		ts.isTemplateMiddle(node) ||
		ts.isTemplateTail(node)
	);
}

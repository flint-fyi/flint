import type { SyntaxKind } from "typescript-native/ast";

import type { WithExitKeys } from "@flint.fyi/core";

import type * as AST from "./types/ast.ts";

export type TypeScriptNodesByName = {
	[
		Node in AST.Node as AST.SyntaxKindNamesByKind[keyof AST.SyntaxKindNamesByKind &
			Node["kind"]]
	]: Node;
};

export type TypeScriptNodeVisitors = WithExitKeys<
	CheckedNodesByKind<TypeScriptNodesByName>
>;

/**
 * Fails to compile if a node map has an entry whose `kind` doesn't match its name.
 */
type CheckedNodesByKind<NodesByName extends NodesKeyedByKind<NodesByName>> =
	NodesByName;

/**
 * Each entry's `kind` must be the SyntaxKind of the same name.
 */
type NodesKeyedByKind<NodesByName> = {
	[Name in keyof NodesByName]: Name extends keyof typeof SyntaxKind
		? { kind: (typeof SyntaxKind)[Name] }
		: never;
};

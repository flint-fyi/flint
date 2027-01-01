import type { CssNode } from "@eslint/css-tree";

import type { WithExitKeys } from "@flint.fyi/core";

export type CssNodesByName = {
	[Node in CssNode as Node["type"]]: Node;
};

export type CssNodeVisitors = WithExitKeys<CssNodesByName>;

export type CssVisitorKey = CssNode["type"];

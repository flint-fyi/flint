import { SyntaxKind } from "tsrs/ast";

import { getFirstEnumValues } from "./getFirstEnumValues.ts";

export const NodeSyntaxKinds: typeof SyntaxKind =
	getFirstEnumValues(SyntaxKind);

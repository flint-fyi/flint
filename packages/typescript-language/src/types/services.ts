import type { SpanMap } from "tsrs/ast";
import type { Program, Project } from "tsrs/sync";

import type * as AST from "./ast.ts";
import type { Checker } from "./checker.ts";

export interface TypeScriptFileServices {
	program: Program;
	project: Project;
	sourceFile: AST.SourceFile;
	spanMap: SpanMap | undefined;
	typeChecker: Checker;
}

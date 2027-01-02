import type { Program } from "typescript";

import type * as AST from "./ast.ts";
import type { Checker } from "./checker.ts";

export interface TypeScriptFileServices {
	/** Whether a language plugin generated the `=` or `:` introducing this initializer. */
	isGeneratedAssignment?: (initializer: AST.Expression) => boolean;
	program: Program;
	sourceFile: AST.SourceFile;
	typeChecker: Checker;
}

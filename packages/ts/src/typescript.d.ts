import "typescript";

declare module "typescript" {
	interface Program {
		/**
		 * Maps from a SourceFile's `.path` to the name of the package it was imported with.
		 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts#L4889
		 */
		readonly sourceFileToPackageName: ReadonlyMap<Path, string>;

		/**
		 * Whether the Program's CompilerHost treats file names as case-sensitive.
		 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts#L4919
		 */
		useCaseSensitiveFileNames(): boolean;
	}

	interface SourceFile extends Declaration, LocalsContainer {
		path: Path;
	}

	/**
	 * Populated once the mapped type's members are resolved.
	 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts#L6779
	 */
	interface MappedType extends ObjectType {
		constraintType?: Type;
		declaration: MappedTypeNode;
		modifiersType?: Type;
	}

	interface Symbol {
		/**
		 * Present on transient symbols, such as instantiated, mapped, and object literal properties.
		 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts#L6134
		 */
		readonly links?: {
			readonly checkFlags?: number;
		};
	}

	interface TypeChecker {
		/**
		 * @param node The expression to get the contextual type of.
		 * @param contextFlags Internal `ContextFlags` bit flags.
		 * @see https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/types.ts#L5517
		 */
		getContextualType(node: Expression, contextFlags: number): Type | undefined;
	}
}

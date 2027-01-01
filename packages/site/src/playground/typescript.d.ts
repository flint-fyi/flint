import "typescript";

declare module "typescript" {
	namespace JsTyping {
		// https://github.com/microsoft/TypeScript/blob/v6.0.3/src/jsTyping/jsTyping.ts
		function nonRelativeModuleNameForTypingCache(moduleName: string): string;
	}

	// https://github.com/microsoft/TypeScript/blob/v6.0.3/src/compiler/moduleNameResolver.ts
	function getTypesPackageName(packageName: string): string;
	function parsePackageName(moduleName: string): {
		packageName: string;
		rest: string;
	};
}

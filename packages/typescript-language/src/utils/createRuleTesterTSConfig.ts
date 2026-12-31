export function createRuleTesterTSConfig(
	defaultCompilerOptions?: Record<string, unknown>,
): {
	"tsconfig.base.json": string;
	"tsconfig.json": string;
} {
	return {
		"tsconfig.base.json": JSON.stringify(
			{
				compilerOptions: {
					lib: ["esnext"],
					module: "nodenext",
					moduleDetection: "force",
					moduleResolution: "nodenext",
					strict: true,
					target: "esnext",
					types: [],
					...defaultCompilerOptions,
				},
			},
			null,
			2,
		),
		"tsconfig.json": JSON.stringify(
			{ extends: "./tsconfig.base.json" },
			null,
			2,
		),
	};
}

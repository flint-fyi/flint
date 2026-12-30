import rule from "./emptyModuleAttributes.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
import data from "./data.json" with {};
`,
			files: {
				"data.json": `{
    "enabled": true
}`,
				"tsconfig.json": `{
    "extends": "./tsconfig.base.json",
    "compilerOptions": {
        "module": "preserve",
        "moduleResolution": "bundler",
        "resolveJsonModule": true
    }
}`,
			},
			output: `
import data from "./data.json" ;
`,
			snapshot: `
import data from "./data.json" with {};
                               ~~~~~~~
                               Empty import attributes serve no purpose and should be removed.
`,
		},
		{
			code: `
import { x } from "./module.js" with {};
`,
			files: {
				"module.ts": `export const x = 1;`,
			},
			output: `
import { x } from "./module.js" ;
`,
			snapshot: `
import { x } from "./module.js" with {};
                                ~~~~~~~
                                Empty import attributes serve no purpose and should be removed.
`,
		},
		{
			code: `
export { x } from "./module.js" with {};
`,
			files: {
				"module.ts": `export const x = 1;`,
			},
			output: `
export { x } from "./module.js" ;
`,
			snapshot: `
export { x } from "./module.js" with {};
                                ~~~~~~~
                                Empty import attributes serve no purpose and should be removed.
`,
		},
		{
			code: `
export * from "./module.js" with {};
`,
			files: {
				"module.ts": `export const x = 1;`,
			},
			output: `
export * from "./module.js" ;
`,
			snapshot: `
export * from "./module.js" with {};
                            ~~~~~~~
                            Empty import attributes serve no purpose and should be removed.
`,
		},
	],
	valid: [
		{
			code: `import data from "./data.json" with { type: "json" };`,
			files: {
				"data.json": `{
    "enabled": true
}`,
				"tsconfig.json": `{
    "extends": "./tsconfig.base.json",
    "compilerOptions": {
        "resolveJsonModule": true
    }
}`,
			},
		},
		{
			code: `
import { x } from "./module.js";
x;
`,
			files: {
				"module.ts": `export const x = 1;`,
			},
		},
		{
			code: `export { x } from "./module.js";`,
			files: {
				"module.ts": `export const x = 1;`,
			},
		},
		{
			code: `export * from "./module.js";`,
			files: {
				"module.ts": `export const x = 1;`,
			},
		},
		{
			code: `import styles from "./styles.css" with { type: "css" };`,
			files: {
				"styles.d.css.ts": `declare const styles: string;
export default styles;`,
				"tsconfig.json": `{
    "extends": "./tsconfig.base.json",
    "compilerOptions": {
        "allowArbitraryExtensions": true
    }
}`,
			},
		},
	],
});

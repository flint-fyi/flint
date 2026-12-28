import rule from "./moduleSpecifierLists.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
import {} from 'module';
`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
			snapshot: `
import {} from 'module';
       ~~
       Import statement with empty specifier list is unnecessary.
`,
			suggestions: [
				{
					id: "removeStatement",
					updated: `

`,
				},
				{
					id: "convertToSideEffectImport",
					updated: `
import 'module';
`,
				},
			],
		},
		{
			code: `
import defaultExport, {} from 'module';
`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
			snapshot: `
import defaultExport, {} from 'module';
                      ~~
                      Import statement with empty specifier list is unnecessary.
`,
			suggestions: [
				{
					id: "removeEmptyBraces",
					updated: `
import defaultExport from 'module';
`,
				},
			],
		},
		{
			code: `
import type {} from 'module';
`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
			snapshot: `
import type {} from 'module';
            ~~
            Import statement with empty specifier list is unnecessary.
`,
			suggestions: [
				{
					id: "removeStatement",
					updated: `

`,
				},
			],
		},
		{
			code: `
export {} from 'module';
`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
			snapshot: `
export {} from 'module';
~~~~~~~~~~~~~~~~~~~~~~~~
Export statement with empty specifier list is unnecessary.
`,
			suggestions: [
				{
					id: "removeStatement",
					updated: `

`,
				},
				{
					id: "convertToSideEffectImport",
					updated: `
import 'module';
`,
				},
			],
		},
		{
			code: `
export type {} from 'module';
`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
			snapshot: `
export type {} from 'module';
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Export statement with empty specifier list is unnecessary.
`,
			suggestions: [
				{
					id: "removeStatement",
					updated: `

`,
				},
				{
					id: "convertToSideEffectImport",
					updated: `
import 'module';
`,
				},
			],
		},
	],
	valid: [
		{
			code: `import { something } from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `import defaultExport from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `import * as namespace from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `import 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `import defaultExport, { named } from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `import defaultExport, * as namespace from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `export { something } from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `export * from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		`const local = 1; export { local };`,
		`const value = 1; export default value;`,
		{
			code: `import type { Type } from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
		{
			code: `export type { Type } from 'module';`,
			files: {
				"node_modules/module/index.d.ts": `
declare const defaultExport: unknown;

export default defaultExport;
export const named: unknown;
export const something: unknown;
export type Type = unknown;
`,
				"node_modules/module/package.json": "{}",
			},
		},
	],
});

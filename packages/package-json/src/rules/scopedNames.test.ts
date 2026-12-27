import { ruleTester } from "../ruleTester.ts";
import rule from "./scopedNames.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
{
	"name": "pkg"
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "pkg"
	        ~~~~~
	        Package name \`pkg\` does not use the preferred scope \`@team\`.
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg"
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "pkg",
	"private": true
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "pkg",
	        ~~~~~
	        Package name \`pkg\` does not use the preferred scope \`@team\`.
	"private": true
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg",
	"private": true
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "@other/pkg"
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "@other/pkg"
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` does not match the preferred scope \`@team\`.
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg"
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "@other/pkg",
	"private": true
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "@other/pkg",
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` does not match the preferred scope \`@team\`.
	"private": true
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg",
	"private": true
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "@other/pkg"
}
`,
			options: { additionallyAllowed: ["@team"] },
			snapshot: `
{
	"name": "@other/pkg"
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` is not in the list of allowed scopes.
}
`,
		},
		{
			code: `
{
	"name": "@other/pkg",
	"private": true
}
`,
			options: { additionallyAllowed: ["@team"] },
			snapshot: `
{
	"name": "@other/pkg",
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` is not in the list of allowed scopes.
	"private": true
}
`,
		},
		{
			code: `
{
	"name": "@other/pkg"
}
`,
			options: { additionallyAllowed: ["@partner"], preferred: "@team" },
			snapshot: `
{
	"name": "@other/pkg"
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` does not match the preferred scope \`@team\`.
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg"
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "pkg"
}
`,
			options: { additionallyAllowed: ["@partner"], preferred: "@team" },
			snapshot: `
{
	"name": "pkg"
	        ~~~~~
	        Package name \`pkg\` does not use the preferred scope \`@team\`.
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg"
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "pkg",
	"private": true
}
`,
			options: { additionallyAllowed: ["@partner"], preferred: "@team" },
			snapshot: `
{
	"name": "pkg",
	        ~~~~~
	        Package name \`pkg\` does not use the preferred scope \`@team\`.
	"private": true
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg",
	"private": true
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "@other/pkg",
	"private": false
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "@other/pkg",
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` does not match the preferred scope \`@team\`.
	"private": false
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg",
	"private": false
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "@other/pkg",
	"private": "true"
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "@other/pkg",
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` does not match the preferred scope \`@team\`.
	"private": "true"
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg",
	"private": "true"
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "@other/pkg",
	"private": []
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "@other/pkg",
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` does not match the preferred scope \`@team\`.
	"private": []
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg",
	"private": []
}
`,
				},
			],
		},
		{
			code: `
{
	"name": "@other/pkg",
	"private": {}
}
`,
			options: { preferred: "@team" },
			snapshot: `
{
	"name": "@other/pkg",
	        ~~~~~~~~~~~~
	        Package name scope \`@other\` does not match the preferred scope \`@team\`.
	"private": {}
}
`,
			suggestions: [
				{
					id: "usePreferredScope",
					updated: `
{
	"name": "@team/pkg",
	"private": {}
}
`,
				},
			],
		},
	],
	valid: [
		`{ "name": "pkg" }`,
		`{ "name": "@other/pkg" }`,
		{
			code: `{}`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "meta": { "name": "pkg" } }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": "" }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": ["pkg"] }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": null }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": 123 }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": true }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": "@team/pkg" }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": "@broken" }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": "@/" }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "private": true, "meta": { "name": "pkg" } }`,
			options: { preferred: "@team" },
		},
		{
			code: `{ "name": "@partner/pkg" }`,
			options: { additionallyAllowed: ["@partner"], preferred: "@team" },
		},
		{
			code: `{ "name": "@team/pkg" }`,
			options: { additionallyAllowed: ["@partner"], preferred: "@team" },
		},
		{
			code: `{ "name": "@team/pkg" }`,
			options: { additionallyAllowed: ["@team"] },
		},
		{
			code: `{ "name": "pkg" }`,
			options: { additionallyAllowed: ["@team"] },
		},
	],
});

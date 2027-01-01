import { ruleTester } from "../ruleTester.ts";
import rule from "./propertyAliasStyles.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
{
    "name": "example",
    "licence": "MIT",
    "version": "1.0.0"
}
`,
			output: `
{
    "name": "example",
    "license": "MIT",
    "version": "1.0.0"
}
`,
			snapshot: `
{
    "name": "example",
    "licence": "MIT",
    ~~~~~~~~~
    Prefer the \`license\` spelling over \`licence\`.
    "version": "1.0.0"
}
`,
		},
		{
			code: `
{
    "bundledDependencies": ["example"]
}
`,
			output: `
{
    "bundleDependencies": ["example"]
}
`,
			snapshot: `
{
    "bundledDependencies": ["example"]
    ~~~~~~~~~~~~~~~~~~~~~
    Prefer the \`bundleDependencies\` spelling over \`bundledDependencies\`.
}
`,
		},
		{
			code: `
{
    "licence": "MIT",
    "bundledDependencies": ["example"]
}
`,
			output: `
{
    "license": "MIT",
    "bundleDependencies": ["example"]
}
`,
			snapshot: `
{
    "licence": "MIT",
    ~~~~~~~~~
    Prefer the \`license\` spelling over \`licence\`.
    "bundledDependencies": ["example"]
    ~~~~~~~~~~~~~~~~~~~~~
    Prefer the \`bundleDependencies\` spelling over \`bundledDependencies\`.
}
`,
		},
		{
			code: `
{
    "license": "MIT"
}
`,
			options: { prefer: { license: "licence" } },
			output: `
{
    "licence": "MIT"
}
`,
			snapshot: `
{
    "license": "MIT"
    ~~~~~~~~~
    Prefer the \`licence\` spelling over \`license\`.
}
`,
		},
		{
			code: `
{
    "bundleDependencies": ["example"]
}
`,
			options: { prefer: { bundleDependencies: "bundledDependencies" } },
			output: `
{
    "bundledDependencies": ["example"]
}
`,
			snapshot: `
{
    "bundleDependencies": ["example"]
    ~~~~~~~~~~~~~~~~~~~~
    Prefer the \`bundledDependencies\` spelling over \`bundleDependencies\`.
}
`,
		},
		{
			code: `
{
    "bundledDependencies": ["example"]
}
`,
			options: { prefer: { license: "licence" } },
			output: `
{
    "bundleDependencies": ["example"]
}
`,
			snapshot: `
{
    "bundledDependencies": ["example"]
    ~~~~~~~~~~~~~~~~~~~~~
    Prefer the \`bundleDependencies\` spelling over \`bundledDependencies\`.
}
`,
		},
		{
			code: `
{
    "licence": "MIT",
    "licence": "Apache-2.0"
}
`,
			output: `
{
    "license": "MIT",
    "license": "Apache-2.0"
}
`,
			snapshot: `
{
    "licence": "MIT",
    ~~~~~~~~~
    Prefer the \`license\` spelling over \`licence\`.
    "licence": "Apache-2.0"
    ~~~~~~~~~
    Prefer the \`license\` spelling over \`licence\`.
}
`,
		},
		{
			code: `
{
    "license": "MIT",
    "licence": "MIT"
}
`,
			snapshot: `
{
    "license": "MIT",
    "licence": "MIT"
    ~~~~~~~~~
    \`licence\` is an alias of \`license\`, which is also declared.
}
`,
			suggestions: [
				{
					id: "removeAlias",
					updated: `
{
    "license": "MIT"
}
`,
				},
			],
		},
		{
			code: `
{
    "license": "MIT",
    "licence": "Apache-2.0"
}
`,
			options: { prefer: { license: "licence" } },
			snapshot: `
{
    "license": "MIT",
    ~~~~~~~~~
    \`license\` is an alias of \`licence\`, which is also declared.
    "licence": "Apache-2.0"
}
`,
			suggestions: [
				{
					id: "removeAlias",
					updated: `
{
    "licence": "Apache-2.0"
}
`,
				},
			],
		},
		{
			code: `
{
    "bundledDependencies": ["example"],
    "bundleDependencies": ["example"]
}
`,
			snapshot: `
{
    "bundledDependencies": ["example"],
    ~~~~~~~~~~~~~~~~~~~~~
    \`bundledDependencies\` is an alias of \`bundleDependencies\`, which is also declared.
    "bundleDependencies": ["example"]
}
`,
			suggestions: [
				{
					id: "removeAlias",
					updated: `
{
    "bundleDependencies": ["example"]
}
`,
				},
			],
		},
		{
			code: `
{
    "licence": "MIT",
    "license": "ISC",
    "licence": "Apache-2.0"
}
`,
			snapshot: `
{
    "licence": "MIT",
    ~~~~~~~~~
    \`licence\` is an alias of \`license\`, which is also declared.
    "license": "ISC",
    "licence": "Apache-2.0"
    ~~~~~~~~~
    \`licence\` is an alias of \`license\`, which is also declared.
}
`,
			suggestions: [
				{
					id: "removeAlias",
					updated: `
{
    "license": "ISC",
    "licence": "Apache-2.0"
}
`,
				},
				{
					id: "removeAlias",
					updated: `
{
    "licence": "MIT",
    "license": "ISC"
}
`,
				},
			],
		},
	],
	valid: [
		`{}`,
		{
			code: `{ "license": "MIT" }`,
			options: { prefer: {} },
		},
		`[]`,
		`{ "license": "MIT" }`,
		`{ "bundleDependencies": ["example"] }`,
		`{ "license": "MIT", "bundleDependencies": ["example"] }`,
		`{ "publishConfig": { "bundledDependencies": ["example"] } }`,
		`{ "config": { "licence": "MIT", "license": "MIT" } }`,
		{
			code: `{ "licence": "MIT" }`,
			options: { prefer: { license: "licence" } },
		},
		{
			code: `{ "bundledDependencies": ["example"] }`,
			options: { prefer: { bundleDependencies: "bundledDependencies" } },
		},
	],
});

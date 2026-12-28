import { ruleTester } from "../ruleTester.ts";
import rule from "./packageJsonExportPresence.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
{
	"exports": "./index.js"
}
`,
			snapshot: `
{
	"exports": "./index.js"
	~~~~~~~~~
	\`exports\` is missing an entry for \`./package.json\`.
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": { ".": "./index.js", "./package.json": "./package.json" }
}
`,
				},
			],
		},
		{
			code: `
{
	"exports": {}
}
`,
			snapshot: `
{
	"exports": {}
	~~~~~~~~~
	\`exports\` is missing an entry for \`./package.json\`.
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": { "./package.json": "./package.json" }
}
`,
				},
			],
		},
		{
			code: `
{
	"exports": {
		"import": "./index.mjs",
		"require": "./index.cjs"
	}
}
`,
			snapshot: `
{
	"exports": {
	~~~~~~~~~
	\`exports\` is missing an entry for \`./package.json\`.
		"import": "./index.mjs",
		"require": "./index.cjs"
	}
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": { ".": {
		"import": "./index.mjs",
		"require": "./index.cjs"
	}, "./package.json": "./package.json" }
}
`,
				},
			],
		},
		{
			code: `
{
	"exports": {
		".": "./index.js",
		"./utils": {
			"import": "./utils.mjs",
			"require": "./utils.cjs"
		}
	}
}
`,
			snapshot: `
{
	"exports": {
	~~~~~~~~~
	\`exports\` is missing an entry for \`./package.json\`.
		".": "./index.js",
		"./utils": {
			"import": "./utils.mjs",
			"require": "./utils.cjs"
		}
	}
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": {
		".": "./index.js",
		"./utils": {
			"import": "./utils.mjs",
			"require": "./utils.cjs"
		},
		"./package.json": "./package.json"
	}
}
`,
				},
			],
		},
		{
			code: `
{
	"exports": { ".": "./index.js" }
}
`,
			snapshot: `
{
	"exports": { ".": "./index.js" }
	~~~~~~~~~
	\`exports\` is missing an entry for \`./package.json\`.
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": { ".": "./index.js", "./package.json": "./package.json" }
}
`,
				},
			],
		},
		{
			code: `
{
	"exports": {
		"./*": "./*"
	}
}
`,
			snapshot: `
{
	"exports": {
	~~~~~~~~~
	\`exports\` is missing an entry for \`./package.json\`.
		"./*": "./*"
	}
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": {
		"./*": "./*",
		"./package.json": "./package.json"
	}
}
`,
				},
			],
		},
		{
			code: `
{
	"publishConfig": {
		"exports": "./index.js"
	}
}
`,
			snapshot: `
{
	"publishConfig": {
		"exports": "./index.js"
		~~~~~~~~~
		\`exports\` is missing an entry for \`./package.json\`.
	}
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"publishConfig": {
		"exports": { ".": "./index.js", "./package.json": "./package.json" }
	}
}
`,
				},
			],
		},
		{
			code: `
{
	"exports": {
		".": "./src/index.ts",
		"./package.json": "./package.json"
	},
	"publishConfig": {
		"exports": {
			".": "./lib/index.js"
		}
	}
}
`,
			snapshot: `
{
	"exports": {
		".": "./src/index.ts",
		"./package.json": "./package.json"
	},
	"publishConfig": {
		"exports": {
		~~~~~~~~~
		\`exports\` is missing an entry for \`./package.json\`.
			".": "./lib/index.js"
		}
	}
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": {
		".": "./src/index.ts",
		"./package.json": "./package.json"
	},
	"publishConfig": {
		"exports": {
			".": "./lib/index.js",
			"./package.json": "./package.json"
		}
	}
}
`,
				},
			],
		},
		{
			code: `
{
	"exports": "./index.js",
	"publishConfig": {
		"exports": null
	}
}
`,
			snapshot: `
{
	"exports": "./index.js",
	~~~~~~~~~
	\`exports\` is missing an entry for \`./package.json\`.
	"publishConfig": {
		"exports": null
	}
}
`,
			suggestions: [
				{
					id: "addPackageJsonExport",
					updated: `
{
	"exports": { ".": "./index.js", "./package.json": "./package.json" },
	"publishConfig": {
		"exports": null
	}
}
`,
				},
			],
		},
	],
	valid: [
		`{}`,
		`[]`,
		`
{
	"exports": null
}
`,
		`
{
	"exports": 123
}
`,
		`
{
	"exports": []
}
`,
		`
{
	"publishConfig": null
}
`,
		`
{
	"publishConfig": {
		"access": "public"
	}
}
`,
		`
{
	"publishConfig": {
		"exports": 123
	}
}
`,
		`
{
	"exports": {
		".": "./index.js",
		"./package.json": "./package.json"
	}
}
`,
		`
{
	"exports": {
		".": "./index.js",
		"./package.json": null
	}
}
`,
		`
{
	"exports": "./src/index.ts",
	"publishConfig": {
		"exports": {
			".": "./lib/index.js",
			"./package.json": "./package.json"
		}
	}
}
`,
	],
});

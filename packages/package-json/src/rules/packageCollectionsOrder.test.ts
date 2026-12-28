import { ruleTester } from "../ruleTester.ts";
import rule from "./packageCollectionsOrder.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
{
	"dependencies": {
		"lodash.debounce": "4.17.11",
		"lodash": "^4.17.11",
		"eslint": "^5.8.0"
	}
}
`,
			output: `
{
	"dependencies": {
		"eslint": "^5.8.0",
		"lodash": "^4.17.11",
		"lodash.debounce": "4.17.11"
	}
}
`,
			snapshot: `
{
	"dependencies": {
		"lodash.debounce": "4.17.11",
		~~~~~~~~~~~~~~~~~
		\`dependencies\` is not sorted in lexicographical order.
		"lodash": "^4.17.11",
		"eslint": "^5.8.0"
	}
}
`,
		},
		{
			code: `
{
	"dependencies": {
		"a": "1.0.0",
		"c": "1.0.0",
		"d": "1.0.0",
		"b": "1.0.0"
	}
}
`,
			output: `
{
	"dependencies": {
		"a": "1.0.0",
		"b": "1.0.0",
		"c": "1.0.0",
		"d": "1.0.0"
	}
}
`,
			snapshot: `
{
	"dependencies": {
		"a": "1.0.0",
		"c": "1.0.0",
		~~~
		\`dependencies\` is not sorted in lexicographical order.
		"d": "1.0.0",
		"b": "1.0.0"
	}
}
`,
		},
		{
			code: `
{
	"config": { "b": 1, "10": 2, "B": 3, "9": 4 }
}
`,
			output: `
{
	"config": { "10": 2, "9": 4, "B": 3, "b": 1 }
}
`,
			snapshot: `
{
	"config": { "b": 1, "10": 2, "B": 3, "9": 4 }
	            ~~~
	            \`config\` is not sorted in lexicographical order.
}
`,
		},
		{
			code: `
{
	"config": { "b": 1, "a": 2, "b": 3 }
}
`,
			output: `
{
	"config": { "a": 2, "b": 1, "b": 3 }
}
`,
			snapshot: `
{
	"config": { "b": 1, "a": 2, "b": 3 }
	            ~~~
	            \`config\` is not sorted in lexicographical order.
}
`,
		},
		{
			code: `
{
	"overrides": {
		"b": {
			"z": "1.0.0",
			"y": "1.0.0"
		},
		"a": "1.0.0"
	}
}
`,
			output: `
{
	"overrides": {
		"a": "1.0.0",
		"b": {
			"z": "1.0.0",
			"y": "1.0.0"
		}
	}
}
`,
			snapshot: `
{
	"overrides": {
		"b": {
		~~~
		\`overrides\` is not sorted in lexicographical order.
			"z": "1.0.0",
			"y": "1.0.0"
		},
		"a": "1.0.0"
	}
}
`,
		},
		{
			code: `
{
	"scripts": {
		"watch": "webpack-dev-server",
		"build": "webpack"
	}
}
`,
			output: `
{
	"scripts": {
		"build": "webpack",
		"watch": "webpack-dev-server"
	}
}
`,
			snapshot: `
{
	"scripts": {
		"watch": "webpack-dev-server",
		~~~~~~~
		\`scripts\` is not sorted in lexicographical order and grouped by lifecycle.
		"build": "webpack"
	}
}
`,
		},
		{
			code: `
{
	"scripts": {
		"build": "webpack",
		"postwatch": "echo test",
		"prebuild": "echo test",
		"watch": "webpack-dev-server"
	}
}
`,
			output: `
{
	"scripts": {
		"prebuild": "echo test",
		"build": "webpack",
		"watch": "webpack-dev-server",
		"postwatch": "echo test"
	}
}
`,
			snapshot: `
{
	"scripts": {
		"build": "webpack",
		~~~~~~~
		\`scripts\` is not sorted in lexicographical order and grouped by lifecycle.
		"postwatch": "echo test",
		"prebuild": "echo test",
		"watch": "webpack-dev-server"
	}
}
`,
		},
		{
			code: `
{
	"scripts": {
		"prebuild": "echo test",
		"postbuild": "echo test"
	}
}
`,
			output: `
{
	"scripts": {
		"postbuild": "echo test",
		"prebuild": "echo test"
	}
}
`,
			snapshot: `
{
	"scripts": {
		"prebuild": "echo test",
		~~~~~~~~~~
		\`scripts\` is not sorted in lexicographical order and grouped by lifecycle.
		"postbuild": "echo test"
	}
}
`,
		},
		{
			code: `
{
	"scripts": {
		"postinstall": "echo test",
		"preinstall": "echo test"
	}
}
`,
			output: `
{
	"scripts": {
		"preinstall": "echo test",
		"postinstall": "echo test"
	}
}
`,
			snapshot: `
{
	"scripts": {
		"postinstall": "echo test",
		~~~~~~~~~~~~~
		\`scripts\` is not sorted in lexicographical order and grouped by lifecycle.
		"preinstall": "echo test"
	}
}
`,
		},
		{
			code: `
{
	"scripts": {
		"build": "echo build",
		"prebuild": "echo prebuild",
		"postbuild": "echo postbuild",
		"watch": "echo watch"
	}
}
`,
			options: { collections: [{ key: "scripts", order: ["watch"] }] },
			output: `
{
	"scripts": {
		"watch": "echo watch",
		"prebuild": "echo prebuild",
		"build": "echo build",
		"postbuild": "echo postbuild"
	}
}
`,
			snapshot: `
{
	"scripts": {
		"build": "echo build",
		~~~~~~~
		\`scripts\` is not sorted in the configured order.
		"prebuild": "echo prebuild",
		"postbuild": "echo postbuild",
		"watch": "echo watch"
	}
}
`,
		},
		{
			code: `
{
	"exports": {
		"./package.json": "./package.json",
		".": "./index.js"
	}
}
`,
			options: { collections: ["exports"] },
			output: `
{
	"exports": {
		".": "./index.js",
		"./package.json": "./package.json"
	}
}
`,
			snapshot: `
{
	"exports": {
		"./package.json": "./package.json",
		~~~~~~~~~~~~~~~~
		\`exports\` is not sorted in lexicographical order.
		".": "./index.js"
	}
}
`,
		},
		{
			code: `
{
  "pnpm": {
    "peerDependencyRules": {
      "allowedVersions": {
        "vue": "2",
        "react": "17"
      }
    }
  }
}
`,
			options: { collections: ["pnpm.peerDependencyRules.allowedVersions"] },
			output: `
{
  "pnpm": {
    "peerDependencyRules": {
      "allowedVersions": {
        "react": "17",
        "vue": "2"
      }
    }
  }
}
`,
			snapshot: `
{
  "pnpm": {
    "peerDependencyRules": {
      "allowedVersions": {
        "vue": "2",
        ~~~~~
        \`pnpm.peerDependencyRules.allowedVersions\` is not sorted in lexicographical order.
        "react": "17"
      }
    }
  }
}
`,
		},
		{
			code: `
{
	"nx": {
		"workspaceLayout": {},
		"affected": {},
		"npmScope": "test"
	}
}
`,
			options: {
				collections: [{ key: "nx", order: ["npmScope", "affected"] }],
			},
			output: `
{
	"nx": {
		"npmScope": "test",
		"affected": {},
		"workspaceLayout": {}
	}
}
`,
			snapshot: `
{
	"nx": {
		"workspaceLayout": {},
		~~~~~~~~~~~~~~~~~
		\`nx\` is not sorted in the configured order.
		"affected": {},
		"npmScope": "test"
	}
}
`,
		},
		{
			code: `
{
	"contributors": [
		{
			"url": "https://example.com/bob",
			"name": "Bob",
			"email": "bob@example.com"
		},
		{
			"email": "alice@example.com",
			"name": "Alice"
		}
	]
}
`,
			options: {
				collections: [{ key: "contributors.*", order: ["name", "url"] }],
			},
			output: `
{
	"contributors": [
		{
			"name": "Bob",
			"url": "https://example.com/bob",
			"email": "bob@example.com"
		},
		{
			"name": "Alice",
			"email": "alice@example.com"
		}
	]
}
`,
			snapshot: `
{
	"contributors": [
		{
			"url": "https://example.com/bob",
			~~~~~
			\`contributors.*\` is not sorted in the configured order.
			"name": "Bob",
			"email": "bob@example.com"
		},
		{
			"email": "alice@example.com",
			~~~~~~~
			\`contributors.*\` is not sorted in the configured order.
			"name": "Alice"
		}
	]
}
`,
		},
		{
			code: `
{
	"funding": [
		"https://example.com/donate",
		{
			"url": "https://github.com/sponsors/bob",
			"type": "github"
		}
	]
}
`,
			options: { collections: ["funding.*"] },
			output: `
{
	"funding": [
		"https://example.com/donate",
		{
			"type": "github",
			"url": "https://github.com/sponsors/bob"
		}
	]
}
`,
			snapshot: `
{
	"funding": [
		"https://example.com/donate",
		{
			"url": "https://github.com/sponsors/bob",
			~~~~~
			\`funding.*\` is not sorted in lexicographical order.
			"type": "github"
		}
	]
}
`,
		},
		{
			code: `
{
	"devEngines": {
		"runtime": [
			{
				"version": ">=24",
				"name": "node"
			}
		]
	}
}
`,
			options: {
				collections: [
					{ key: "devEngines.runtime.*", order: ["name", "version"] },
				],
			},
			output: `
{
	"devEngines": {
		"runtime": [
			{
				"name": "node",
				"version": ">=24"
			}
		]
	}
}
`,
			snapshot: `
{
	"devEngines": {
		"runtime": [
			{
				"version": ">=24",
				~~~~~~~~~
				\`devEngines.runtime.*\` is not sorted in the configured order.
				"name": "node"
			}
		]
	}
}
`,
		},
		{
			code: `
{
	"keywords": ["typescript", "eslint", "package-json"]
}
`,
			output: `
{
	"keywords": ["eslint", "package-json", "typescript"]
}
`,
			snapshot: `
{
	"keywords": ["typescript", "eslint", "package-json"]
	             ~~~~~~~~~~~~
	             \`keywords\` is not sorted in lexicographical order.
}
`,
		},
		{
			code: `
{
	"files": [
		"lib",
		"dist"
	]
}
`,
			output: `
{
	"files": [
		"dist",
		"lib"
	]
}
`,
			snapshot: `
{
	"files": [
		"lib",
		~~~~~
		\`files\` is not sorted in lexicographical order.
		"dist"
	]
}
`,
		},
		{
			code: `
{
	"os": ["linux", "!win32"]
}
`,
			output: `
{
	"os": ["!win32", "linux"]
}
`,
			snapshot: `
{
	"os": ["linux", "!win32"]
	       ~~~~~~~
	       \`os\` is not sorted in lexicographical order.
}
`,
		},
		{
			code: `
{
	"platforms": ["zebra", "win32", "alpha", "darwin"]
}
`,
			options: {
				collections: [{ key: "platforms", order: ["win32", "darwin"] }],
			},
			output: `
{
	"platforms": ["win32", "darwin", "alpha", "zebra"]
}
`,
			snapshot: `
{
	"platforms": ["zebra", "win32", "alpha", "darwin"]
	              ~~~~~~~
	              \`platforms\` is not sorted in the configured order.
}
`,
		},
		{
			code: `
{
	"keywords": ["b", "a"],
	"os": ["linux", "darwin"]
}
`,
			output: `
{
	"keywords": ["a", "b"],
	"os": ["darwin", "linux"]
}
`,
			snapshot: `
{
	"keywords": ["b", "a"],
	             ~~~
	             \`keywords\` is not sorted in lexicographical order.
	"os": ["linux", "darwin"]
	       ~~~~~~~
	       \`os\` is not sorted in lexicographical order.
}
`,
		},
	],
	valid: [
		`{}`,
		`[]`,
		`
{
	"scripts": {
		"prebuild": "echo test",
		"build": "echo test",
		"postbuild": "echo test",
		"watch": "echo test"
	}
}
`,
		`
{
	"scripts": {
		"preinstall": "echo test",
		"postinstall": "echo test"
	}
}
`,
		`
{
	"scripts": {
		"lint": "echo test",
		"poster": "echo test"
	}
}
`,
		`
{
	"scripts": {
		"postwatch": "echo test",
		"pretest": "echo test"
	}
}
`,
		`
{
	"exports": {
		"types": "./index.d.ts",
		"import": "./index.mjs",
		"default": "./index.cjs"
	}
}
`,
		`
{
	"nested": {
		"devDependencies": {
			"typescript": "4.8.4",
			"eslint": "5.8.0"
		}
	}
}
`,
		`
{
	"dependencies": "invalid"
}
`,
		`
{
	"keywords": ["eslint", "package-json", "typescript"]
}
`,
		`
{
	"keywords": ["duplicate", "duplicate"]
}
`,
		`
{
	"files": []
}
`,
		`
{
	"files": ["only-one"]
}
`,
		`
{
	"files": ["z.txt", 1, "a.txt"]
}
`,
		`
{
	"files": [["z.txt", "a.txt"]]
}
`,
		`
{
	"files": ["lib", "dist", "!dist/test"]
}
`,
		{
			code: `
{
	"files": ["lib", "dist", "!dist/test"]
}
`,
			options: { collections: [{ key: "files", order: ["dist"] }] },
		},
		{
			code: `
{
	"scripts": {
		"watch": "webpack-dev-server",
		"build": "webpack"
	}
}
`,
			options: { collections: ["devDependencies"] },
		},
		{
			code: `
{
	"scripts": {
		"watch": "webpack-dev-server",
		"build": "webpack"
	}
}
`,
			options: { collections: [] },
		},
		{
			code: `
{
	"scripts": {
		"watch": "echo watch",
		"prebuild": "echo prebuild",
		"build": "echo build",
		"postbuild": "echo postbuild"
	}
}
`,
			options: { collections: [{ key: "scripts", order: ["watch"] }] },
		},
		{
			code: `
{
	"devDependencies": {
		"a": "1",
		"b": "2"
	},
	"nx": {
		"npmScope": "test",
		"affected": {},
		"workspaceLayout": {}
	}
}
`,
			options: {
				collections: [
					"devDependencies",
					{ key: "nx", order: ["npmScope", "affected"] },
				],
			},
		},
		{
			code: `
{
	"contributors": [
		{
			"name": "Bob",
			"email": "bob@example.com"
		},
		"Alice <alice@example.com>"
	]
}
`,
			options: {
				collections: [{ key: "contributors.*", order: ["name", "email"] }],
			},
		},
		{
			code: `
{
	"contributors": [
		{
			"name": "Bob",
			"email": "bob@example.com"
		}
	]
}
`,
			options: { collections: ["contributors"] },
		},
		{
			code: `
{
	"nx": {
		"affected": {
			"b": 2,
			"a": 1
		}
	}
}
`,
			options: { collections: ["nx.*"] },
		},
		{
			code: `
{
	"foo": [[{ "b": 2, "a": 1 }]]
}
`,
			options: { collections: ["foo.*"] },
		},
		{
			code: `
{
	"foo": [{ "bar": { "b": 2, "a": 1 } }]
}
`,
			options: { collections: ["foo.bar", "foo.0.bar", "foo.*.bar"] },
		},
	],
});

// Written by data.mjs: how each plugin's page says to configure it.
export default {
	"json": {
		"files": "json.files.all",
		"from": "flint",
		"only": {},
		"presets": [
			"logical"
		],
		"variable": "json"
	},
	"md": {
		"files": "md.files.all",
		"from": "flint",
		"only": {},
		"presets": [
			"logical",
			"logicalStrict",
			"stylistic",
			"stylisticStrict"
		],
		"variable": "md"
	},
	"package-json": {
		"files": "packageJson.files.all",
		"from": "flint",
		"only": {},
		"presets": [
			"logical",
			"stylistic",
			"sorting"
		],
		"variable": "packageJson"
	},
	"ts": {
		"files": "ts.files.all",
		"from": "flint",
		"only": {
			"javascript": "ts.files.javascript"
		},
		"presets": [
			"logical",
			"logicalStrict",
			"stylistic",
			"stylisticStrict",
			"performanceStrict",
			"javascript"
		],
		"variable": "ts"
	},
	"yaml": {
		"files": "yaml.files.all",
		"from": "flint",
		"only": {},
		"presets": [
			"logical",
			"logicalStrict",
			"stylistic",
			"stylisticStrict"
		],
		"variable": "yaml"
	},
	"browser": {
		"files": "ts.files.all",
		"from": "@flint.fyi/browser",
		"only": {},
		"presets": [
			"logical",
			"logicalStrict",
			"stylistic",
			"stylisticStrict"
		],
		"variable": "browser"
	},
	"flint": {
		"files": "ts.files.all",
		"from": "@flint.fyi/plugin-flint",
		"only": {},
		"presets": [
			"logical",
			"logicalStrict",
			"stylistic",
			"stylisticStrict"
		],
		"variable": "flint"
	},
	"jsx": {
		"files": "jsx.files.all",
		"from": "@flint.fyi/jsx",
		"only": {},
		"presets": [
			"logical",
			"logicalStrict",
			"stylistic"
		],
		"variable": "jsx"
	},
	"node": {
		"files": "ts.files.all",
		"from": "@flint.fyi/node",
		"only": {},
		"presets": [
			"logical",
			"stylistic",
			"stylisticStrict"
		],
		"variable": "node"
	},
	"spelling": {
		"files": "globs.all",
		"from": "@flint.fyi/spelling",
		"only": {},
		"presets": [
			"logical"
		],
		"variable": "spelling"
	},
	"changesets": {
		"files": "changesets.files.all",
		"from": "@flint.fyi/changesets",
		"only": {},
		"presets": [
			"logical",
			"stylistic"
		],
		"variable": "changesets"
	}
};

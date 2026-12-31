import type { AnyLevelDeep } from "@flint.fyi/utils";

import type { defineConfig } from "../configs/defineConfig.ts";
import type { FilesValue } from "./files.ts";
import type { AnyRule } from "./rules.ts";

/**
 * Wrapper object for a config, as defined by {@link ConfigDefinition}.
 * @see {@link https://flint.fyi/configuration/|flint.fyi/configuration}
 */
export interface Config {
	/**
	 * Underling config definition as passed to {@link defineConfig}.
	 */
	definition: ConfigDefinition;

	/**
	 * @internal
	 */
	isFlintConfig: true;
}

/**
 * Definition of a new linter configuration for a Flint config file,
 * as is typically passed to {@link defineConfig}.
 */
export interface ConfigDefinition {
	/**
	 * Location to store the flint cache file.
	 * This can be either a direct path to a json file, or the directory where the `flint.json` cache file will be stored.
	 * @default `node_modules/.cache/flint.json`
	 * @see {@link https://flint.fyi/configuration/#cacheLocation|flint.fyi/configuration#cacheLocation}
	 */
	cacheLocation?: string;

	/**
	 * Path to another config that this one should extend from
	 * @see https://github.com/flint-fyi/flint/issues/64
	 */
	extends?: string;

	/**
	 * A list of glob patterns to ignore from linting.
	 * In addition to these patterns, Flint respects `.gitignore` files in the working directory and its subdirectories.
	 * When the working directory is the root of a Git repository or linked worktree, Flint also respects the repository's `.git/info/exclude`.
	 * Patterns in `.gitignore` take precedence over those in `.git/info/exclude`.
	 * @see {@link https://flint.fyi/configuration/#ignore|flint.fyi/configuration#ignore}
	 */
	ignore?: string[];

	/**
	 * For a root config, you can define a list of "projects" using glob patterns.
	 * @example `projects: ["packages/*"]`
	 * @see https://github.com/flint-fyi/flint/issues/64
	 */
	projects?: string[];

	/**
	 * Specifies the files to be linted alongside the rules and settings to lint with.
	 * @see {@link https://flint.fyi/configuration/#use|flint.fyi/configuration#use}
	 */
	use: ConfigUseDefinition[];
}

/**
 * A rule or presets of rules to enable in a {@link ConfigUseDefinition}.
 */
export type ConfigRuleDefinition = AnyRule | ConfigRuleDefinitionObject;

export interface ConfigRuleDefinitionObject {
	options: boolean | object;
	rule: AnyRule;
}

/**
 * An entry in the {@link ConfigDefinition} `use` array of a Flint config.
 * @see {@link https://flint.fyi/configuration/#use|flint.fyi/configuration#use}
 */
export interface ConfigUseDefinition {
	/**
	 * A list of glob patterns describing which file(s) to lint.
	 * @see {@link https://flint.fyi/configuration/#files|flint.fyi/configuration#files}
	 */
	files: AnyLevelDeep<FilesValue>;

	/**
	 * Any number of rules and/or presets of rules to enable for those files.
	 * @see {@link https://flint.fyi/configuration/#rules|flint.fyi/configuration#rules}
	 */
	rules: AnyLevelDeep<ConfigRuleDefinition>;
}

/**
 * Representation of a config that's been loaded from disk.
 */
export interface ProcessedConfigDefinition extends ConfigDefinition {
	/**
	 * Original file path of the loaded config file.
	 */
	filePath: string;
}

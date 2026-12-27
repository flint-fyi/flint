import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { yaml } from "@codemirror/lang-yaml";
import type { LanguageSupport } from "@codemirror/language";
import {
	getFileExtension,
	getPlaygroundParser,
} from "~/playground/getPlaygroundParser.ts";
import type { PlaygroundParser } from "~/playground/types.ts";

import type { PlaygroundIcons } from "./PlaygroundIcons.ts";

export interface PlaygroundFileType {
	editorSupport: () => LanguageSupport;
	icon: keyof Pick<
		PlaygroundIcons,
		"cssIcon" | "javaScriptIcon" | "jsonIcon" | "typeScriptIcon" | "yamlIcon"
	>;
	name: string;
}

/**
 * Names of the parsers that create language reports, such as type errors.
 */
export const playgroundParserNames: Record<PlaygroundParser, string> = {
	css: "CSS",
	json: "JSON",
	typescript: "TypeScript",
	yaml: "YAML",
};

export function getPlaygroundFileType(
	fileName: string,
): PlaygroundFileType | undefined {
	const parser = getPlaygroundParser(fileName);

	if (!parser) {
		return undefined;
	}

	if (parser === "css") {
		return { editorSupport: css, icon: "cssIcon", name: "CSS" };
	}

	if (parser === "json") {
		return { editorSupport: json, icon: "jsonIcon", name: "JSON" };
	}

	if (parser === "yaml") {
		return { editorSupport: yaml, icon: "yamlIcon", name: "YAML" };
	}

	const extension = getFileExtension(fileName) ?? "";
	const isJavaScript = extension.includes("j");
	const isJsx = extension.endsWith("x");

	return {
		editorSupport: () => javascript({ jsx: isJsx, typescript: !isJavaScript }),
		icon: isJavaScript ? "javaScriptIcon" : "typeScriptIcon",
		name: `${isJavaScript ? "JavaScript" : "TypeScript"}${isJsx ? " (JSX)" : ""}`,
	};
}

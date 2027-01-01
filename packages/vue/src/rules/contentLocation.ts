import { NodeTypes } from "@vue/compiler-dom";

import { reportSourceCode } from "@flint.fyi/volar-language";
import { vueLanguage } from "@flint.fyi/vue-language";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(vueLanguage, {
	about: {
		description: "Reports content outside top-level blocks in Vue files.",
		id: "contentLocation",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		outsideBlock: {
			primary:
				"Content outside top-level blocks is ignored by the Vue compiler.",
			secondary: [
				"Vue single-file components only process top-level blocks such as `<template>`, `<script>`, `<style>`, and custom blocks.",
				"Text or code placed outside those blocks is silently dropped, so it never renders or executes.",
			],
			suggestions: [
				"Move this content into the appropriate top-level block, or remove it if it is unused.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				SourceFile(_node, services) {
					if (services.vue == null) {
						return;
					}

					const { sfc } = services.vue;
					let runStart: number | undefined;
					let runEnd = 0;

					const reportRun = () => {
						if (runStart == null) {
							return;
						}

						const raw = sfc.loc.source.slice(runStart, runEnd);
						const leading = raw.length - raw.trimStart().length;
						if (leading < raw.length) {
							const trailing = raw.length - raw.trimEnd().length;
							const range = {
								begin: runStart + leading,
								end: runEnd - trailing,
							};

							reportSourceCode(context, {
								message: "outsideBlock",
								range,
								suggestions: [
									{
										id: "removeContent",
										range,
										text: "",
									},
								],
							});
						}

						runStart = undefined;
					};

					for (const child of sfc.children) {
						if (
							child.type === NodeTypes.TEXT ||
							child.type === NodeTypes.INTERPOLATION
						) {
							if (runStart != null && child.loc.start.offset !== runEnd) {
								reportRun();
							}
							runStart ??= child.loc.start.offset;
							runEnd = child.loc.end.offset;
						} else {
							reportRun();
						}
					}

					reportRun();
				},
			},
		};
	},
});

import { fileURLToPath } from "node:url";

import { unified } from "@astrojs/markdown-remark";
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import { konamiEmojiBlast } from "@konami-emoji-blast/astro";
import { defineConfig } from "astro/config";
import { fontless } from "fontless";
import { remarkAddTwoslash } from "remark-add-twoslash";
import { remarkHeadingId } from "remark-custom-heading-id";
import starlightBlog from "starlight-blog";
import starlightLinksValidator from "starlight-links-validator";
import starlightSidebarTopics from "starlight-sidebar-topics";
import Macros from "unplugin-macros/vite";

interface HastNode {
	children?: HastNode[];
	tagName?: string;
	type: string;
	value?: string;
}

// rehype-raw (via hast-util-raw >=9.2) drops empty text nodes,
// which leaves empty code blocks without the text child that rehype-expressive-code requires.
function rehypeEmptyCodeText(): (tree: HastNode) => void {
	return function restoreEmptyCodeText(node: HastNode): void {
		if (!node.children) {
			return;
		}

		const [onlyChild] = node.children;
		if (
			node.tagName === "pre" &&
			node.children.length === 1 &&
			onlyChild.tagName === "code" &&
			onlyChild.children &&
			!onlyChild.children.length
		) {
			onlyChild.children.push({ type: "text", value: "" });
			return;
		}

		for (const child of node.children) {
			restoreEmptyCodeText(child);
		}
	};
}

const astro2tsxStubId = "\0astro2tsx-stub";
const packageSpecNodeId = "\0package-spec-node";

export default defineConfig({
	experimental: {
		parallelPrerender: { workers: 4 },
	},
	image: {
		domains: [
			"ampcode.com",
			"avatars.githubusercontent.com",
			"www.netlify.com",
		],
	},
	integrations: [
		konamiEmojiBlast(),
		starlight({
			components: {
				Head: "./src/components/Head.astro",
				Header: "./src/components/Header.astro",
				Hero: "./src/components/Hero.astro",
				Pagination: "./src/components/Pagination.astro",
			},
			customCss: ["./src/styles.css"],
			favicon: "/logo.png",
			logo: {
				src: "./src/assets/logo.png",
			},
			plugins: [
				starlightBlog({
					authors: {
						joshuakgoldberg: {
							name: "Josh Goldberg",
							picture: "/team/joshuakgoldberg.webp",
							title: "Creator & Maintainer",
							url: "https://joshuakgoldberg.com",
						},
					},
				}),
				starlightLinksValidator(),
				starlightSidebarTopics(
					[
						{
							icon: "open-book",
							id: "about",
							items: [
								{ label: "About Flint", link: "about" },
								{ label: "CLI", link: "cli" },
								{ label: "Configuration", link: "configuration" },
								{ label: "Glossary", link: "glossary" },
								{ label: "FAQs", link: "faqs" },
								{
									collapsed: true,
									items: [
										{
											label: "Code of Conduct",
											link: "project/code-of-conduct",
										},
										{ label: "Contributing", link: "project/contributing" },
										{
											label: "Contributing with AI",
											link: "project/contributing-with-ai",
										},
										{ label: "Development", link: "project/development" },
										{ label: "Maintenance", link: "project/maintenance" },
										{ label: "Team", link: "project/team" },
									],
									label: "Project",
								},
							],
							label: "About",
							link: "about",
						},
						{
							icon: "list-format",
							id: "rules",
							items: [
								{
									items: [
										{ label: "Implementing", link: "rules/implementing" },
										{
											label: "Not Implementing",
											link: "rules/not-implementing",
										},
									],
									label: "All Rules",
								},
								{
									items: [
										{ label: "JSON", link: "rules/json" },
										{ label: "Markdown", link: "rules/md" },
										{ label: "PackageJSON", link: "rules/package-json" },
										{ label: "TypeScript", link: "rules/ts" },
										{ label: "YAML", link: "rules/yaml" },
									],
									label: "Core Plugins",
								},
								{
									items: [
										{ label: "Browser", link: "rules/browser" },
										{ label: "Flint", link: "rules/flint" },
										{ label: "JSX", link: "rules/jsx" },
										{ label: "Node", link: "rules/node" },
										{ label: "Spelling", link: "rules/spelling" },
									],
									label: "Focused Plugins",
								},
								{
									items: [
										{ label: "Astro", link: "rules/astro" },
										{ label: "Changesets", link: "rules/changesets" },
										{ label: "CSS", link: "rules/css" },
										{ label: "Next", link: "rules/next" },
										{ label: "Nuxt", link: "rules/nuxt" },
										{ label: "React", link: "rules/react" },
										{ label: "SolidJS", link: "rules/solid" },
										{ label: "Svelte", link: "rules/svelte" },
										{ label: "Vitest", link: "rules/vitest" },
										{ label: "Vue", link: "rules/vue" },
									],
									label: "Incubator Plugins",
								},
							],
							label: "Rules",
							link: "rules",
						},
						{
							icon: "laptop",
							label: "Playground",
							link: "playground",
						},
					],
					{ exclude: ["/blog", "/blog/**/*", "/playground"] },
				),
			],
			social: [
				{
					href: "https://flint.fyi/discord/",
					icon: "discord",
					label: "Discord",
				},
				{
					href: "https://github.com/flint-fyi/flint",
					icon: "github",
					label: "Github",
				},
			],
			tableOfContents: {
				maxHeadingLevel: 4,
			},
			title: "Flint",
		}),
		react({ compiler: true }),
	],
	markdown: {
		processor: unified({
			rehypePlugins: [rehypeEmptyCodeText],
			remarkPlugins: [
				remarkAddTwoslash({
					excludes: [/content\/docs\/blog/, /content\/docs\/rules\/\w+\/\w+/],
				}),
				remarkHeadingId,
			],
		}),
	},
	redirects: {
		"/discord": "https://discord.gg/cFK3RAUDhy",
		"/rules/performance": "/rules/ts/#performancestrict",
		"/rules/performance/deletes": "/rules/ts/deletes/",
		"/rules/performance/importednamespacedynamicaccesses":
			"/rules/ts/importednamespacedynamicaccesses/",
		"/rules/performance/loopawaits": "/rules/ts/loopawaits/",
		"/rules/performance/loopfunctions": "/rules/ts/loopfunctions/",
		"/rules/performance/spreadaccumulators": "/rules/ts/spreadaccumulators/",
		"/rules/ts/typeassertionsstyles": "/rules/ts/typeassertionstyles/",
		"/team": "/project/team/",
	},
	site: "https://flint.fyi",
	trailingSlash: "always",
	vite: {
		define: {
			__filename: "import.meta.filename",
			// @typescript-eslint/project-service reads this in the playground, but
			// browsers don't have process and Vite only replaces it in builds.
			"process.env.TYPESCRIPT_ESLINT_INTERNAL_REUSE_DECLARATION_FILES":
				"undefined",
		},
		plugins: [
			Macros(),
			fontless({
				defaults: { styles: ["normal"] },
				families: [
					{ name: "JetBrains Mono", weights: [400, 600] },
					{ name: "Nunito", weights: [400, 600, 700, 800] },
					{ name: "Platypi", weights: [800] },
				],
				processCSSVariables: true,
			}),
			{
				// The site never converts .astro files to TSX, and once bundled,
				// @astrojs/astro2tsx can't find the .wasm file it reads relative to itself.
				enforce: "pre",
				load(id) {
					return id === astro2tsxStubId
						? "export const AstroFrontmatterStatus = {}; export function convertToTsx() { throw new Error('@astrojs/astro2tsx is stubbed in the site build.'); }"
						: undefined;
				},
				name: "flint:stub-astro2tsx",
				resolveId(id) {
					return id === "@astrojs/astro2tsx" ? astro2tsxStubId : undefined;
				},
			},
		],
		resolve: {
			alias: {
				// https://github.com/csstree/csstree/issues/314#issuecomment-3794237969
				"css-tree": "css-tree/dist/csstree.esm",
			},
			conditions: ["node", "import", "default", "browser"],
		},
		worker: {
			format: "es",
			plugins: () => [
				{
					// The package.json plugin validates dependency specs with npm-package-arg,
					// which needs these Node.js modules to read file: specs.
					enforce: "pre",
					load(id) {
						return id === packageSpecNodeId
							? "export const URL = globalThis.URL; export function homedir() { return '/'; }"
							: undefined;
					},
					name: "flint:package-spec-node",
					resolveId(id, importer) {
						if (!importer?.includes("npm-package-arg")) {
							return undefined;
						}

						if (id === "node:path") {
							return fileURLToPath(import.meta.resolve("pathe"));
						}

						return id === "node:os" || id === "node:url"
							? packageSpecNodeId
							: undefined;
					},
				},
			],
		},
	},
});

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

import { rehypeEmptyCodeText } from "./src/util/rehypeEmptyCodeText.ts";

export default defineConfig({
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
										{ label: "Performance", link: "rules/performance" },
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
					],
					{ exclude: ["/blog", "/blog/**/*"] },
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
		react(),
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
		"/rules/ts/typeassertionsstyles": "/rules/ts/typeassertionstyles/",
		"/team": "/project/team/",
	},
	site: "https://flint.fyi",
	trailingSlash: "always",
	vite: {
		define: {
			__filename: "import.meta.filename",
		},
		plugins: [
			fontless({
				defaults: { styles: ["normal"] },
				families: [
					{ name: "JetBrains Mono", weights: [400, 600] },
					{ name: "Nunito", weights: [400, 600, 700, 800] },
					{ name: "Platypi", weights: [800] },
				],
				processCSSVariables: true,
			}),
		],
		resolve: {
			alias: {
				// The site never converts .astro files to TSX, and once bundled,
				// @astrojs/astro2tsx can't find the .wasm file it reads relative to itself.
				"@astrojs/astro2tsx": fileURLToPath(
					new URL("src/util/astro2tsxStub.ts", import.meta.url),
				),
				// https://github.com/csstree/csstree/issues/314#issuecomment-3794237969
				"css-tree": "css-tree/dist/csstree.esm",
			},
			conditions: ["node", "import", "default", "browser"],
		},
	},
});

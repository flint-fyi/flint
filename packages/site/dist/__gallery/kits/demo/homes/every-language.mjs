import { entriesFor, writeConfig } from "../config.js";
import { configurable, read } from "../data.mjs";
import { becomeSponsor, button, copy, escape, example, find, github, headline, inline, installCommand, link, plugins, saveMarks, sponsorList, token, writeHome } from "../pieces.mjs";

// The first example is the large one.
const languages = [
	{ config: { ts: ["logical", "stylistic"] }, examples: ["ts/isNaNComparisons", "ts/nullishCoalescingOperators", "ts/numberMethodRanges", "browser/documentDomains", "ts/arrayMutableSorts"], id: "typescript", name: "TypeScript", plugins: ["ts", "browser", "vitest", "flint", "node"], what: "TypeScript and JavaScript" },
	{ config: { jsx: ["logical", "stylistic"] }, examples: ["jsx/ariaProps", "jsx/altTexts", "jsx/ariaRoleValidity", "jsx/clickEventKeyEvents", "jsx/headingContents"], id: "jsx", name: "JSX", plugins: ["jsx", "react", "next", "solid"] },
	{ config: { json: ["logical"], "package-json": ["logical", "stylistic"] }, examples: ["json/keyDuplicates", "json/keyNormalization", "json/valueSafety", "package-json/binNameCasing"], id: "json", name: "JSON", plugins: ["json", "package-json"] },
	{ config: { md: ["logical", "stylistic"] }, examples: ["md/headingIncrements", "md/mediaSyntaxReversals", "md/linkFragments", "md/imageAltTexts", "md/referenceLikeUrls"], id: "markdown", name: "Markdown", plugins: ["md", "changesets"] },
	{ config: { yaml: ["logical", "stylistic"] }, examples: ["yaml/emptySequenceEntries", "yaml/numericTrailingZeros", "yaml/stringMappingKeys", "yaml/blockMappings"], id: "yaml", name: "YAML", plugins: ["yaml"] },
	{ examples: ["css/hexColorValidity"], id: "css", name: "CSS", plugins: ["css"] },
	{ examples: ["astro/clientOnlyDirectiveValues", "astro/setHtmlDirectives"], id: "astro", name: "Astro", plugins: ["astro"] },
	{ examples: ["svelte/rawSpecialElements"], id: "svelte", name: "Svelte", plugins: ["svelte"] },
	{ examples: ["vue/vForKeys"], id: "vue", name: "Vue", plugins: ["vue", "nuxt"] },
];
const plugin = (id) => plugins.find((each) => each.id === id);
const later = (id) => [...read(`rules/${id}`).matchAll(/_ruleNameCell_\w+"><code>(\w+)<\/code>/g)].map(([, name]) => name);

function panel({ config, examples, id, name, plugins: ids, what = name }, at) {
	const own = ids.map(plugin);
	const [main] = own;
	const count = own.reduce((sum, each) => sum + each.count, 0);
	const [first, ...others] = examples.map((rule) => example(rule));
	const more = others
		.map(({ html, messages, rule }) => `<li><div>${html}</div><div><p class="l-message">${inline(messages[0])}</p><p>${link(rule.href, `${rule.plugin}/${rule.name}`)}</p></div></li>`)
		.join("");
	const missing = config ? [] : later(main.id);
	const written = config && writeConfig(entriesFor(config, configurable), configurable).map((line) => line.map(({ role, text }) => (role ? token(role, text) : escape(text))).join("")).join("\n");
	return `<div class="l-panel" role="tabpanel" id="lints-${id}" aria-labelledby="choose-${id}"${at ? " hidden" : ""}>
<section class="l-example"><div class="l-count"><p><b>${count}</b> <span>${count === 1 ? "rule" : "rules"} for ${what}${own.filter((each) => each.count).length > 1 ? `, in ${own.filter((each) => each.count).length} plugins` : ""}</span></p><p>${link(`/rules/${main.id}/`, `Go to the ${name} plugin`)}</p></div>
<div class="l-report">${first.html}<div class="l-says"><p class="l-message">${inline(first.messages[0])}</p><p>${inline(first.explanation.secondary[0])}</p><p>${link(first.rule.href, `${first.rule.plugin}/${first.rule.name}`)}</p></div></div></section>
${more ? `<section class="l-more"><h2>More that Flint finds in ${name}</h2><ul>${more}</ul></section>` : ""}
<section class="l-setup"><div><h2>${own.length > 1 ? `Plugins for ${name}` : `The ${name} plugin`}</h2><dl>${own.map((each) => `<div><dt>${link(`/rules/${each.id}/`, each.name)}</dt><dd>${inline(each.description)}</dd><dd>${each.planned === undefined ? `${each.count} ${each.count === 1 ? "rule" : "rules"}` : each.count ? `${each.count} of ${each.planned} rules so far` : `${each.planned} rules planned`}</dd></div>`).join("")}</dl></div>
${
	config
		? `<div><h2>Turn them on</h2><pre class="d-code" tabindex="0"><code>${written}</code></pre><p>${link("/configuration/", "Read about configuration")}</p></div>`
		: `<div><h2>Still to come</h2><p class="l-later">${missing.slice(0, 24).map((rule) => `<span>${rule.replace(/(?<=[a-z\d])(?=[A-Z])/g, "<wbr>")}</span>`).join(" ")}</p>${missing.length > 24 ? `<p>${link(`/rules/${main.id}/`, `And ${missing.length - 24} more`)}</p>` : ""}</div>`
}</section>
</div>`;
}

export default function build(theme) {
	writeHome(
		theme,
		`<section class="l-top"><div class="l-title">${headline}<div><p>${copy.hybrid}</p><p class="l-actions">${button("primary", "/about/", "Get started")}${button("secondary", "/playground/", "Try the playground")}</p></div></div>
<div class="l-pick"><div class="l-names" role="tablist" aria-label="Languages">${languages.map(({ id, name }, at) => `<button type="button" role="tab" id="choose-${id}" data-choose="${id}" aria-controls="lints-${id}" aria-selected="${!at}" tabindex="${at ? -1 : 0}">${name}</button>`).join(" ")}</div><button type="button" class="l-play" aria-pressed="false" aria-label="Play through every language"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="l-start" d="M8 5.500v13l10.500-6.500z"/><path class="l-stop" d="M7.500 5.500h3v13h-3zM13.500 5.500h3v13h-3z"/></svg></button></div></section>
${languages.map(panel).join("\n")}
<section class="l-every"><h2>In every language, Flint checks your ${link(find("spelling/cspell").href, "spelling")} too.</h2></section>
<section class="l-install"><h2>Add it to your project</h2>${installCommand}</section>
<section class="l-together"><div><h2>${copy.gatherTitle}</h2><p>${copy.gather}</p><p class="l-links">${link("/discord/", "Join our Discord")}${link("/blog/", "Read our blog")}${link(github, "Star on GitHub")}</p></div><div><h2>${copy.sponsorsTitle}</h2>${sponsorList}<p>${link(becomeSponsor, "Become a sponsor")}</p></div></section>`,
		{ htmlAttributes: 'data-language="typescript" ' },
	);
	saveMarks(theme, {
		dark: { flame: "#ffb454", heart: "#f4553a", squiggle: "#fff3dc", width: 13 },
		light: { flame: "#ff9d2e", heart: "#d93a1f", squiggle: "#2a2313", width: 13 },
	});
}

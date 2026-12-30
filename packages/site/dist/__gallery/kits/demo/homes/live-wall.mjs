import { read } from "../data.mjs";
import { becomeSponsor, button, command, copy, example, find, fixedLines, github, headline, inline, link, managerTabs, plugins, rules, sample, saveMarks, sponsorList, total, working, writeHome } from "../pieces.mjs";

const part = (title, body, { aside = "", id = "" } = {}) => `<section class="w-part"${id ? ` id="${id}"` : ""}><header><h2>${title}</h2>${aside ? `<p>${aside}</p>` : ""}</header>${body}</section>`;

const report = (id) => {
	const { explanation, html, messages, rule } = example(id);
	return part(`<a href="${rule.href}">${id}</a>`, `${html}<p class="w-message">${inline(messages[0])}</p><p>${inline(explanation.secondary[0])}</p><p>${inline(explanation.suggestions[0])}</p>`, { aside: "Report" });
};

const equivalents = (id) => {
	const rule = find(id);
	const page = read(`rules/${rule.plugin}/${rule.slug}`);
	const list = page.slice(page.indexOf('id="equivalents-in-other-linters"')).match(/<ul>([\s\S]*?)<\/ul>/)[1];
	return [...list.matchAll(/<li>([^<:]*):\s*(<a [\s\S]*?)<\/li>/g)].map(([, linter, links]) => `<div><dt>${linter}</dt><dd>${links.replaceAll("</a><a", "</a> <a")}</dd></div>`).join("");
};

export default function build(theme) {
	const tab = example("ts/arrayIncludes", { at: 4 });
	const good = example("ts/arrayIncludes", { at: 2, kind: "good" });
	const lists = ["json", "yaml", "node"].map((id) => ({ id, name: plugins.find((plugin) => plugin.id === id).name, rules: rules.filter((rule) => rule.plugin === id) }));
	const ts = plugins.find(({ id }) => id === "ts");
	const switches = ts.presets.filter(({ id }) => id !== "javascript");
	const masks = {};
	for (const rule of rules.filter(({ plugin }) => plugin === "ts")) {
		const mask = switches.reduce((bits, { id }, at) => bits | (rule.presets.includes(id) ? 1 << at : 0), 0);
		masks[mask] = (masks[mask] ?? 0) + 1;
	}
	const start = ["logical", "stylistic"];
	const on = rules.filter(({ plugin, presets }) => plugin === "ts" && presets.some((preset) => start.includes(preset))).length;
	const first = ["ts/anyAssignments", "ts/unnecessaryComparisons", "ts/deprecated", "ts/caseFallthroughs"].map(find);
	const parts = {
		config: part("flint.config.ts", sample("configuration", (code) => code.includes("globs.all")).html, { aside: link("/configuration/", "Configuration") }),
		disable: part("Turn a rule off for one line", `${sample("directives", (code) => code.includes("disable-next-line")).html}<p>Or for ${link("/directives/", "a few lines or a whole file")}.</p>`),
		equivalents: part("Coming from another linter?", `<p>${link(find("ts/forInArrays").href, "ts/forInArrays")} by its other names:</p><dl>${equivalents("ts/forInArrays")}</dl>`),
		fix: part("Fixes", `<div data-fixes><ol>${fixedLines.map(({ html, prefix, suffix }) => `<li><code class="d-code">${prefix}${html}${suffix}</code></li>`).join("")}</ol><p class="w-row"><button type="button" class="w-button" data-fix aria-pressed="false"><span>Apply all three</span><span>Undo</span></button> ${link("/cli/#--fix", "flint --fix")}</p></div>`),
		gather: part(copy.gatherTitle, `<p>${copy.gather}</p><p class="w-row">${link("/discord/", "Join our Discord")}${link("/blog/", "Read our blog")}${link(github, "GitHub")}</p>`),
		install: part("Install", `<div data-scope>${managerTabs()}<p class="w-command">${command("install", "wall-install")}<button type="button" class="w-button" data-copy="#wall-install">Copy</button></p></div>`),
		plugin: part("Rules by plugin", `<div class="w-tabs" role="tablist" aria-label="Plugins">${lists.map(({ id, name }, at) => `<button type="button" role="tab" id="wall-${id}" aria-controls="wall-${id}-rules" aria-selected="${!at}" tabindex="${at ? -1 : 0}">${name}</button>`).join("")}</div>${lists.map(({ id, rules: own }, at) => `<ul class="w-list" id="wall-${id}-rules" role="tabpanel" aria-labelledby="wall-${id}"${at ? " hidden" : ""}>${own.map((rule) => `<li>${link(rule.href, rule.name)}<span>${inline(rule.about)}</span></li>`).join("")}</ul>`).join("")}`),
		plugins: part(`${total} rules in ${working.length} plugins`, `<ul class="w-bars">${working.map(({ count, id, name }) => `<li>${link(`/rules/${id}/`, name.replace(" (and JavaScript)", ""))}<i style="--part: ${(count / working[0].count).toFixed(3)}"></i><b>${count}</b></li>`).join("")}</ul>`),
		presets: part("Presets for TypeScript", `<div class="w-presets" data-presets='${JSON.stringify(masks)}'>${switches.map(({ count, id }) => `<button type="button" role="switch" aria-checked="${start.includes(id)}"><span>${id}</span><b>${count}</b></button>`).join("")}<p aria-live="polite"><b data-on>${on}</b> of ${ts.count} rules on</p><div class="w-meter"><i style="--part: ${(on / ts.count).toFixed(3)}"></i></div></div>`),
		search: part(`<label for="wall-search">Find a rule</label>`, `<div class="w-search"><input id="wall-search" type="search" placeholder="Try “await” or “heading”" autocomplete="off" spellcheck="false"><ul class="w-list" aria-live="polite">${first.map((rule) => `<li>${link(rule.href, `${rule.plugin}/${rule.name}`)}<span>${inline(rule.about)}</span></li>`).join("")}</ul></div>`, { aside: link("/rules/", "All rules") }),
		sponsors: part(copy.sponsorsTitle, `${sponsorList}<p>${link(becomeSponsor, "Become a sponsor")}</p>`),
		tabs: part(`<a href="${tab.rule.href}">ts/arrayIncludes</a>`, `<div class="w-tabs" role="tablist" aria-label="Examples of ts/arrayIncludes"><button type="button" role="tab" id="wall-bad" aria-controls="wall-bad-code" aria-selected="true">Incorrect</button><button type="button" role="tab" id="wall-good" aria-controls="wall-good-code" aria-selected="false" tabindex="-1">Correct</button></div><div id="wall-bad-code" role="tabpanel" aria-labelledby="wall-bad">${tab.html}<p class="w-message">${inline(tab.messages[0])}</p></div><div id="wall-good-code" role="tabpanel" aria-labelledby="wall-good" hidden>${good.html}</div>`, { aside: "Examples" }),
		types: part("Sheltered by types", `<p>${copy.types}</p>`),
		trips: part("No wasted trips", `<p>${copy.trips}</p>`),
	};
	const column = (names, name) => `<div class="w-column ${name}">${names.join("")}</div>`;
	writeHome(
		theme,
		`<div class="w-wall">
<div class="w-title">${headline}<p>${copy.hybrid}</p><p class="w-actions">${button("primary", "/about/", "Get started")}${button("secondary", "/playground/", "Try the playground")}</p></div>
${column([parts.search, report("jsx/altTexts"), parts.plugins, parts.disable, report("css/hexColorValidity")], "w-first")}
${column([report("ts/forInArrays"), parts.install, parts.plugin, report("package-json/binNameCasing"), parts.trips], "w-second")}
${column([parts.presets, parts.config, parts.fix, parts.gather], "w-third")}
${column([parts.tabs, report("yaml/numericTrailingZeros"), parts.equivalents, report("json/keyDuplicates"), parts.types, report("md/imageAltTexts"), parts.sponsors], "w-fourth")}
</div>`,
	);
	saveMarks(theme, {
		dark: { flame: "#ffb27a", heart: "#ff5238", squiggle: "#ff7a5e", width: 14 },
		light: { flame: "#ffab6e", heart: "#e2361a", squiggle: "#d5310f", width: 14 },
	});
}

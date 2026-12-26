import { presets as allPresets, read } from "../data.mjs";
import { becomeSponsor, button, copy, example, github, headline, inline, installCommand, link, plugins, rules, saveMarks, sponsorList, total, working, writeHome } from "../pieces.mjs";

// How the field is laid out: TypeScript, then every other plugin in rows, with how many tiles wide each one is.
const rows = [[["package-json", 20]], [["jsx", 20]], [["browser", 9], ["md", 8], ["json", 2]], [["flint", 7], ["vitest", 7], ["yaml", 5]], [["node", 6], ["changesets", 2], ["astro", 1], ["css", 1], ["spelling", 1], ["svelte", 1], ["vue", 1]]];
const start = ["logical", "stylistic"];
const bitsOf = (names) => names.reduce((bits, name) => bits | (1 << allPresets.indexOf(name)), 0);
const names = { ts: "TypeScript (and JavaScript)" };

const group = (id, columns) => {
	const own = rules.filter((rule) => rule.plugin === id);
	const plugin = plugins.find((each) => each.id === id);
	return `<div class="t-group" data-plugin="${id}" style="--columns: ${columns}"><p>${link(`/rules/${id}/`, names[id] ?? plugin.name)}</p><div class="t-tiles">${own.map(({ href, name, presets }) => `<a href="${href}" aria-label="${id}/${name}" data-in="${bitsOf(presets)}"${presets.some((preset) => start.includes(preset)) ? " data-on" : ""} tabindex="-1"></a>`).join("")}</div></div>`;
};

// A preset's rules as a block of tiles, four deep.
const strip = (count) => {
	let path = "";
	for (let at = 0; at < count; at++) {
		path += `M${Math.floor(at / 4) * 8} ${(at % 4) * 8}h6v6h-6z`;
	}
	return `<svg viewBox="0 0 304 30" aria-hidden="true"><path d="${path}"/></svg>`;
};

const opened = ["ts/forDirections", "jsx/ariaRoleValidity", "package-json/privateValidity", "ts/stringCaseMismatches", "md/linkFragments", "yaml/blockSequences", "vitest/nodeTestImports"];

export default function build(theme) {
	const placed = ["ts", ...rows.flat().map(([id]) => id)];
	if (working.some(({ id }) => !placed.includes(id))) {
		throw new Error("A plugin is missing from the field");
	}
	const on = rules.filter(({ presets }) => presets.some((preset) => start.includes(preset))).length;
	const table = read("rules/ts");
	const about = [...table.slice(table.indexOf('id="presets"')).matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1, 8).map(([, row]) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => cell.replace(/<[^>]*>|[✅☑\uFE0F]/gu, "").trim()));
	const ts = plugins.find(({ id }) => id === "ts");
	const documented = about.filter(([name]) => ts.presets.some(({ id }) => id === name));
	if (documented.length !== 6) {
		throw new Error("The table of presets changed");
	}
	const shown = opened.map((id) => example(id));
	for (const { messages, rule } of shown) {
		if (!messages.length) {
			throw new Error(`Nothing is reported for ${rule.name}`);
		}
	}
	writeHome(
		theme,
		`<section class="t-top">${headline}<p>${copy.hybrid}</p>
<div class="t-tools"><p class="t-actions">${button("primary", "/about/", "Get started")}${button("secondary", "/playground/", "Try the playground")}</p><label class="t-search"><span class="d-only-screenreader">Find a rule</span><input type="search" placeholder="Type to find a rule" autocomplete="off" spellcheck="false" aria-describedby="t-reading"></label></div></section>
<section class="t-field" aria-label="Every rule"><div class="t-groups">${group("ts", 17)}<div class="t-rest">${rows.map((row) => `<div class="t-row">${row.map(([id, columns]) => group(id, columns)).join("")}</div>`).join("")}</div></div>
<div class="t-under"><p class="t-reading" id="t-reading"><b>${total} rules, a tile for each</b><span>${on} are on with these presets. Pick a tile to read about its rule.</span></p>
<div class="t-presets" role="group" aria-label="Presets">${allPresets.map((preset) => `<button type="button" aria-pressed="${start.includes(preset)}" data-bit="${bitsOf([preset])}">${preset}</button>`).join("")}</div></div></section>
<section class="t-open"><h2>What’s behind a tile</h2><ul>${shown.map(({ html, messages, rule }) => `<li data-plugin="${rule.plugin}"><p class="t-name">${link(rule.href, `${rule.plugin}/${rule.name}`)}</p>${html}<p class="t-message">${inline(messages[0])}</p></li>`).join("")}</ul></section>
<section class="t-sets"><h2>TypeScript’s presets</h2><dl>${documented.map(([name, when, description]) => `<div><dt>${link(`/rules/ts/#${name.toLowerCase()}`, name)}</dt><dd>${inline(description)}${when ? ` <span>Recommended: ${when.toLowerCase()}.</span>` : ""}</dd><dd class="t-strip" data-plugin="ts"><b>${ts.presets.find(({ id }) => id === name).count}</b>${strip(ts.presets.find(({ id }) => id === name).count)}</dd></div>`).join("")}</dl></section>
<section class="t-end"><div><h2>Turn some on</h2><p>${copy.sensible}</p>${installCommand}</div><div><h2>${copy.gatherTitle}</h2><p>${copy.gather}</p><p class="t-links">${link("/discord/", "Join our Discord")}${link("/blog/", "Read our blog")}${link(github, "Star on GitHub")}</p></div><div><h2>${copy.sponsorsTitle}</h2>${sponsorList}<p>${link(becomeSponsor, "Become a sponsor")}</p></div></section>`,
	);
	saveMarks(theme, {
		dark: { flame: "#ffb35c", heart: "#f0508a", squiggle: "#f47aa8", width: 14 },
		light: { flame: "#ffa640", heart: "#d11a5e", squiggle: "#c2145a", width: 14 },
	});
}

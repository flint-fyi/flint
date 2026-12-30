import { becomeSponsor, button, copy, example, fixedLines, github, headline, inline, installCommand, link, plugins, saveMarks, sample, sponsorList, total, working, writeHome } from "../pieces.mjs";

const picks = [
	"ts/forInArrays",
	"ts/anyAssignments",
	"ts/caseFallthroughs",
	"ts/unnecessaryTernaries",
	"jsx/altTexts",
	"jsx/ariaProps",
	"browser/scriptUrls",
	"node/nodeProtocols",
	"json/keyDuplicates",
	"package-json/binNameCasing",
	"md/headingIncrements",
	"md/bareUrls",
	"yaml/numericTrailingZeros",
	"css/hexColorValidity",
	"vue/vForKeys",
	"svelte/rawSpecialElements",
];
const nameOf = (id) => plugins.find((plugin) => plugin.id === id).name.replace(" (and JavaScript)", "");

export default function build(theme) {
	const reports = picks.map((id) => example(id, { wrapLines: true }));
	let group;
	const list = reports
		.map(({ messages, rule }, at) => {
			const label = rule.plugin === group ? "" : `<p class="v-group" role="presentation">${nameOf(rule.plugin)}</p>`;
			group = rule.plugin;
			return `${label}<button type="button" role="tab" id="report-${at}" aria-controls="viewer-${at}" aria-selected="${!at}" tabindex="${at ? -1 : 0}"><b>${rule.name}</b> <span>${inline(messages[0])}</span></button>`;
		})
		.join("");
	const panels = reports
		.map(({ code, column, explanation, html, line, messages, reports: found, rule }, at) => {
			// The message goes under the last line of what it's about.
			const lines = html.split('<span class="d-line">');
			const end = code.slice(0, found[0].end).split("\n").length;
			lines[end] = lines[end].replace("</span></code>", `</span>`).replace("</code></pre>", "");
			const callout = `<span class="v-callout"><span>${inline(messages[0])}</span></span>`;
			const isLast = end === lines.length - 1;
			lines[end] += callout + (isLast ? "</code></pre>" : "");
			return `<article id="viewer-${at}" role="tabpanel" aria-labelledby="report-${at}"${at ? " hidden" : ""}>
<header><h2><a href="${rule.href}">${rule.plugin}/${rule.name}</a></h2><p>${rule.presets.length ? rule.presets.join(", ") : "Not in a preset"}</p><p class="v-place">Line ${line}, column ${column}</p></header>
<div class="v-code">${lines.join('<span class="d-line">')}</div>
<div class="v-why"><div>${explanation.secondary.map((text) => `<p>${inline(text)}</p>`).join("")}</div><div><h3>${explanation.suggestions.length > 1 ? "Suggestions" : "Suggestion"}</h3><ul>${explanation.suggestions.map((text) => `<li>${inline(text)}</li>`).join("")}</ul><p><a href="${rule.href}">Read about ${rule.name}</a></p></div></div>
</article>`;
		})
		.join("\n");
	const config = sample("configuration", (code) => code.includes("debuggerStatements: false"));
	writeHome(
		theme,
		`<section class="v-hero"><div class="v-intro">${headline}<div><p>${copy.hybrid}</p><div class="v-start">${installCommand}${button("primary", "/about/", "Get started")}</div></div></div>
<div class="v-viewer not-content" id="viewer">
<div class="v-list"><div class="v-list-top"><h2>Reports</h2><p>From the examples in Flint’s docs</p></div><div role="tablist" aria-label="Reports" aria-orientation="vertical">${list}</div></div>
<div class="v-open"><div class="v-bar"><div class="v-presenter" role="group" aria-label="Presenter"><button type="button" data-presenter="brief" aria-pressed="false">Brief</button><button type="button" data-presenter="detailed" aria-pressed="true">Detailed</button></div><p class="v-count"><span data-at>1</span> of ${reports.length}</p><button type="button" class="v-step" data-step="-1" aria-label="Previous report"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg></button><button type="button" class="v-step" data-step="1" aria-label="Next report"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button></div>
${panels}</div>
</div></section>
<section class="v-fix"><div><h2>Three reports, one <code>--fix</code></h2><p>${copy.fixes} These are the ones for <a href="/rules/ts/unnecessaryternaries/">ts/unnecessaryTernaries</a>.</p></div>
<div class="v-fixes" data-fixes><ol>${fixedLines.map(({ html, message, prefix, suffix }) => `<li><code class="d-code">${prefix}<span class="v-swap">${html}</span>${suffix}</code><p>${inline(message)}</p></li>`).join("")}</ol><button type="button" class="v-apply" data-fix aria-pressed="false"><span>Apply fixes</span><span>Undo</span></button></div></section>
<section class="v-config"><div class="v-file">${config.html}</div><div><h2>Config you can read</h2><p>${copy.config} ${copy.sensible}</p><p>${link("/configuration/", "Read about configuration")}</p></div></section>
<section class="v-rules"><h2>${total} rules so far, for more than JavaScript and TypeScript</h2><ul>${working.map(({ count, id, name }) => `<li><a href="/rules/${id}/"><span>${name.replace(" (and JavaScript)", "")}</span><b>${count}</b></a></li>`).join("")}</ul></section>
<section class="v-people"><div><h2>${copy.gatherTitle}</h2><p>${copy.gather}</p><p>${link("/discord/", "Join our Discord")}${link(github, "Star on GitHub")}${link("/blog/", "Read our blog")}</p></div><div><h2>${copy.sponsorsTitle}</h2><p>${copy.sponsors}</p>${sponsorList}<p>${link(becomeSponsor, "Become a sponsor")}</p></div></section>`,
	);
	saveMarks(theme, {
		dark: { flame: "#ff9d5c", heart: "#f4553f", squiggle: "#a79dff", width: 12 },
		light: { flame: "#ff9d5c", heart: "#e33a26", squiggle: "#4a35e8", width: 12 },
	});
}

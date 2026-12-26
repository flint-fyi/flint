import { becomeSponsor, button, command, copy, example, fixedLines, github, headline, inline, link, managerTabs, sample, saveMarks, sponsors, total, working, writeHome } from "../pieces.mjs";

const samples = [
	["One preset", (code) => code.includes("rules: ts.presets.logical,") && !code.includes("ignore") && !code.includes("exclude") && code.includes("files: ts.files.all"), "Any number of rules and presets go on any number of files."],
	["Two presets", (code) => code.includes("rules: [ts.presets.logical, ts.presets.stylistic]") && !code.includes("md,"), "These are the two to start with."],
	["Your own changes", (code) => code.includes("debuggerStatements: false"), "This turns one rule off and changes another’s options."],
	["More languages", (code) => code.includes("globs.all"), "This one lints Markdown and TypeScript, and spell-checks both."],
];

export default function build(theme) {
	const report = example("ts/forInArrays", { wrapLines: true });
	const { explanation, messages, rule } = report;
	const configs = samples.map(([name, test, about]) => ({ about, name, ...sample("configuration", test) }));
	const step = (id, text, pane, name = "") => `<section class="s-step ${name}" data-step="${id}"${id === "install" ? "" : ` id="${id}"`}><div class="s-words">${text}</div><div class="s-pane" data-pane="${id}"><div class="s-in">${pane}</div></div></section>`;
	writeHome(
		theme,
		`<div class="s-story" data-now="install">
${step(
	"install",
	`${headline}<p>${copy.hybrid}</p><div class="s-actions">${button("primary", "/about/", "Get started")}${button("secondary", "/playground/", "Try the playground")}</div>`,
	`<p class="s-label">Install it</p>${managerTabs("Package manager to install with")}<p class="s-huge">${command("install", "install-command")}</p><button type="button" class="s-copy" data-copy="#install-command">Copy</button>`,
)}
${step("configure", `<h2>Say what to lint, in TypeScript</h2><p>${copy.config} Presets turn on the rules that belong together.</p><p>${link("/configuration/", "Read about configuration")}</p>`, `<div class="s-tabs" role="tablist" aria-label="Configurations">${configs.map(({ name }, at) => `<button type="button" role="tab" id="config-tab-${at}" aria-controls="config-${at}" aria-selected="${!at}" tabindex="${at ? -1 : 0}">${name}</button>`).join("")}</div>${configs.map(({ about, html }, at) => `<div id="config-${at}" role="tabpanel" aria-labelledby="config-tab-${at}"${at ? " hidden" : ""}>${html}<p class="s-note">${about}</p></div>`).join("")}`)}
${step(
	"run",
	`<h2>Run it, and only what changed is linted again</h2><p>${copy.trips}</p><p>${link("/cli/", "Read about the CLI")}</p>`,
	`${managerTabs("Package manager to run with")}<p class="s-huge">${command("run")}</p><div class="s-found"><p>example.ts</p><p><span>1:1</span> ${inline(messages[0])} <a href="${rule.href}">ts/forInArrays</a></p><p>Found 1 report across 1 file.</p></div>`,
)}
${step(
	"read",
	`<h2>Read what’s wrong, and why</h2><p>${copy.types} And each report explains itself.</p><p>${link("/rules/", `See all ${total} rules`)}</p>`,
	`${report.html}<div class="s-report"><p class="s-message">${inline(messages[0])}</p>${explanation.secondary.map((text) => `<p>${inline(text)}</p>`).join("")}<p><b>Suggestion:</b> ${inline(explanation.suggestions[0])}</p><p><a href="${rule.href}">ts/forInArrays</a></p></div>`,
)}
${step(
	"fix",
	`<h2>Let Flint fix what’s safe to fix</h2><p>Adding <code>--fix</code> will instruct Flint to continuously re-run (up to 10 times), fixing code and re-linting files.</p><p>${link("/cli/#--fix", "Read about fixing")}</p>`,
	`${managerTabs("Package manager to fix with")}<p class="s-huge">${command("fix")}</p><div class="s-fixes" data-fixes><ol>${fixedLines.map(({ html, prefix, suffix }) => `<li><code class="d-code">${prefix}${html}${suffix}</code></li>`).join("")}</ol><button type="button" data-fix aria-pressed="false"><span>Fix them</span><span>Undo</span></button></div>`,
)}
<nav class="s-nav" aria-label="Steps">${[["_top", "Install"], ["configure", "Configure"], ["run", "Run"], ["read", "Read"], ["fix", "Fix"]].map(([id, name], at) => `<a href="#${id}"${at ? "" : ' aria-current="step"'}>${name}</a>`).join("")}</nav>
</div>
<section class="s-end"><h2>${total} rules, and counting</h2><ul class="s-plugins">${working.map(({ count, id, name }) => `<li style="--share: ${count}"><a href="/rules/${id}/">${name.replace(" (and JavaScript)", "")} <b>${count}</b></a></li>`).join("")}</ul>
<div class="s-people"><p>${copy.gather} ${link("/discord/", "Join our Discord")}, ${link(github, "star Flint on GitHub")} or ${link("/blog/", "read our blog")}.</p><p>${copy.sponsors} ${sponsors.map(({ href, name }) => link(href, name)).join(", ")}. ${link(becomeSponsor, "Become a sponsor")}</p></div></section>`,
	);
	saveMarks(theme, {
		dark: { flame: "#ffb066", heart: "#ee5a3a", smooth: true, squiggle: "#4fd69c", width: 12 },
		light: { flame: "#ffa655", heart: "#dc3f22", smooth: true, squiggle: "#04724d", width: 12 },
	});
}

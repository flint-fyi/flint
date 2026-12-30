import { becomeSponsor, button, copy, find, github, headline, link, plugins, rules, sample, saveMarks, sponsorList, writeHome } from "../pieces.mjs";
import { presets as allPresets } from "../data.mjs";

// How the docs' own example of several languages starts.
const start = { md: ["logical"], spelling: ["logical"], ts: ["logical", "stylistic"] };
const order = ["ts", "jsx", "json", "package-json", "md", "yaml", "browser", "node", "flint", "changesets", "spelling"];
const short = (plugin) => plugin.name.replace("TypeScript (and JavaScript)", "TypeScript, JavaScript");

export default function build(theme) {
	const chosen = order.map((id) => plugins.find((plugin) => plugin.id === id));
	const missing = plugins.filter(({ count, id }) => count && !order.includes(id));
	const columns = allPresets.filter((preset) => chosen.some((plugin) => plugin.presets.some(({ id }) => id === preset)));
	const on = (plugin, presets) => presets.some((preset) => start[plugin]?.includes(preset));
	const enabled = rules.filter((rule) => on(rule.plugin, rule.presets));
	// For counting without loading every rule: how many rules of each plugin are in each combination of presets.
	const data = Object.fromEntries(
		chosen.map((plugin) => {
			const masks = {};
			for (const rule of rules.filter((each) => each.plugin === plugin.id)) {
				const mask = rule.presets.reduce((bits, preset) => bits | (1 << allPresets.indexOf(preset)), 0);
				masks[mask] = (masks[mask] ?? 0) + 1;
			}
			return [plugin.id, masks];
		}),
	);
	const config = sample("configuration", (code) => code.includes("globs.all"), { wrapLines: true });
	const example = sample("configuration", (code) => code.includes("debuggerStatements: false"));
	const table = `<table class="b-board"><caption class="d-only-screenreader">Presets of each plugin, with how many rules each turns on</caption><thead><tr><th scope="col">Plugin</th>${columns.map((preset) => `<th scope="col"><span>${preset.replace(/(?<=[a-z])(?=[A-Z])/, "<wbr>")}</span></th>`).join("")}</tr></thead><tbody>${chosen
		.map(
			(plugin) =>
				`<tr><th scope="row"><a href="/rules/${plugin.id}/">${short(plugin)}</a></th>${columns
					.map((preset) => {
						const own = plugin.presets.find(({ id }) => id === preset);
						return `<td>${own ? `<button type="button" aria-pressed="${on(plugin.id, [preset])}" data-plugin="${plugin.id}" data-preset="${preset}" aria-label="${short(plugin)}, ${preset}, ${own.count} ${own.count === 1 ? "rule" : "rules"}">${own.count}</button>` : ""}</td>`;
					})
					.join("")}</tr>`,
		)
		.join("")}</tbody></table>`;
	writeHome(
		theme,
		`<section class="b-hero"><div class="b-title">${headline}<p>${copy.hybrid}</p><p class="b-actions">${button("primary", "/about/", "Get started")}${button("secondary", "/playground/", "Try the playground")}</p></div>
<div class="b-tool" id="builder">
<div class="b-pick"><div class="b-head"><h2>Pick what to turn on</h2><p><button type="button" data-set="core">Recommended for core plugins</button><button type="button" data-set="none">Clear</button></p></div>${table}
<p class="b-later">${missing.map((plugin) => link(`/rules/${plugin.id}/`, plugin.name)).join(", ").replace(/, ([^,]*)$/, " and $1")} have rules too, but no documented presets yet.</p></div>
<div class="b-result"><div class="b-head"><h2>flint.config.ts</h2><p><button type="button" data-copy-config>Copy</button><button type="button" data-copy-link>Copy link</button></p></div><div class="b-file" data-file>${config.html}</div><p class="b-total" aria-live="polite"><b data-total>${enabled.length}</b> <span>rules on</span></p></div>
</div></section>
<section class="b-on"><div class="b-on-title"><h2>What that turns on</h2><p>${copy.rules}</p></div><ul data-rules>${enabled.map((rule) => `<li>${link(rule.href, `<span>${rule.plugin}/</span><wbr>${rule.name.replace(/(?<=[a-z\d])(?=[A-Z])/g, "<wbr>")}`)}</li>`).join("")}</ul></section>
<section class="b-tune"><div><h2>Then change any rule by name</h2><p>Rules can be configured or disabled by calling to the <code>rules</code> method of their plugin. This turns off ${link(find("ts/debuggerStatements").href, "debuggerStatements")} and changes an option of ${link(find("ts/namespaceDeclarations").href, "namespaceDeclarations")}.</p><p>${link("/configuration/", "Read about configuration")}</p></div><div class="b-file">${example.html}</div></section>
<section class="b-more"><div><h2>${copy.gatherTitle}</h2><p>${copy.gather}</p><p>${link("/discord/", "Join our Discord")}${link("/blog/", "Read our blog")}${link(github, "Star on GitHub")}</p></div><div><h2>${copy.sponsorsTitle}</h2>${sponsorList}<p>${link(becomeSponsor, "Become a sponsor")}</p></div></section>
<script type="application/json" id="builder-data">${JSON.stringify({ core: chosen.filter(({ group }) => group === "core").map(({ id }) => id), masks: data, presets: allPresets })}</script>`,
	);
	saveMarks(theme, {
		dark: { flame: "#ffb35f", heart: "#f35a3c", squiggle: "#3fc6f7", width: 13 },
		light: { flame: "#ffa64a", heart: "#e2401f", squiggle: "#0086bf", width: 13 },
	});
}

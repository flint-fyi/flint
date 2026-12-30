import { pluginPage, rule } from "../../kits/grid/kit.js";

const root = document.documentElement;

function element(name, className, ...children) {
	const created = document.createElement(name);
	created.className = className;
	created.append(...children);
	return created;
}

function cell(value, href, name, about) {
	const link = element("a", "", element("strong", "", String(value)), element("span", "", element("b", "", name), ` ${about}`));
	link.href = href;
	return element("li", "", link);
}

// A plugin's page opens with its own numbers, all read from the page itself.
function plugin() {
	const content = document.querySelector(".sl-markdown-content");
	const progress = [...content.querySelectorAll("p")].find((paragraph) => paragraph.textContent.startsWith("Implemented:"));
	const [, done, all] = /(\d+) of (\d+)/.exec(progress?.textContent ?? "") ?? [];
	if (!all) {
		return;
	}
	const table = progress.nextElementSibling;
	table.id = "implemented";
	const row = element(
		"ul",
		"counts not-content",
		cell(done, "#implemented", done === "1" ? "rule" : "rules", "implemented"),
		cell(all, "#implemented", all === "1" ? "rule" : "rules", "planned in all"),
	);
	const presets = content.querySelector("h2#presets")?.parentElement;
	let count = 0;
	for (let next = presets?.nextElementSibling; next && !next.matches(".level-h2"); next = next.nextElementSibling) {
		count = Math.max(count, next.matches("table") ? next.tBodies[0].rows.length : 0);
	}
	if (count) {
		row.append(cell(count, "#presets", count === 1 ? "preset" : "presets", "to choose from"));
	}
	progress.classList.add("told");
	const top = content.querySelector(".plugin-top-main");
	if (top) {
		top.after(row);
	} else {
		progress.before(row);
	}
}

// The site has no previous or next on its rule pages, so each one gets its plugin's.
async function neighbors() {
	const slot = document.querySelector("footer .pagination-links");
	const response = slot && (await fetch(new URL("./rules.json", import.meta.url)));
	const rules = response?.ok ? (await response.json())[rule.plugin] : undefined;
	const place = rules?.findIndex(([slug]) => slug === rule.slug) ?? -1;
	if (place < 0) {
		return;
	}
	const plugins = document.querySelector(`#starlight__sidebar a[href="/rules/${rule.plugin}/"]`)?.textContent.trim() ?? rule.plugin;
	const link = (direction, target) => {
		const created = element("a", direction, element("span", "", direction === "prev" ? "Previous" : "Next"), element("b", "", target[1]));
		created.href = `/rules/${rule.plugin}/${target[0]}/`;
		created.rel = direction;
		return created;
	};
	const spot = element("p", "spot", `Rule ${place + 1} of ${rules.length} in ${plugins}`);
	const nav = element("nav", "neighbors print:hidden", spot);
	nav.setAttribute("aria-label", `More rules in ${plugins}`);
	if (rules[place - 1]) {
		nav.append(link("prev", rules[place - 1]));
	}
	if (rules[place + 1]) {
		nav.append(link("next", rules[place + 1]));
	}
	slot.replaceWith(nav);
}

try {
	if (pluginPage) {
		plugin();
	}
	if (rule) {
		await neighbors();
	}
} finally {
	root.dataset.readyCounts = "";
}

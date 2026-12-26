import { element, filterRules, includesAll, isRulePage, loadAliases, start, words } from "../../kits/docs/kit.js";

const remembered = "flint-rules-list";

/** What a list is called, from its own link in the sidebar. */
function listName() {
	const name = document.querySelector("#starlight__sidebar .top-level [aria-current=page]")?.textContent.trim();
	return name === "Implementing" ? "All rules" : `${name} rules`;
}

function showList() {
	const main = document.querySelector("main .sl-markdown-content");
	const heading = main.querySelector(".sl-heading-wrapper:has(> #rules)");
	const list = heading?.nextElementSibling;
	const intro = main.querySelector(".plugin-top-main");
	if (heading && intro && list.querySelector("table")) {
		// The list is what a plugin's page is for, so it comes first, on the page and in its contents.
		const { nextElementSibling } = intro;
		(nextElementSibling.matches(".plugin-top-focused") ? nextElementSibling : intro).after(heading, list);
		for (const item of document.querySelectorAll('starlight-toc a[href="#rules"], mobile-starlight-toc a[href="#rules"]')) {
			item.parentElement.parentElement.firstElementChild.after(item.parentElement);
		}
	}

	const filter = filterRules({ highlight: true, selects: true });
	if (!filter) {
		return;
	}
	const { controls, done, form, getMatched, rows } = filter;
	const counts = element("dl", { className: "rules-counts" });
	const add = (label, value) => counts.append(element("div", {}, element("dt", {}, label), element("dd", {}, value.toLocaleString("en"))));
	if (rows[0].preset) {
		add("Implemented", done);
		add("Not yet", rows.length - done);
		add("In a preset", rows.filter((rule) => rule.preset !== "none").length);
	} else {
		add("Not implementing", rows.length);
	}
	const plugins = new Set(rows.map((rule) => rule.plugin)).size;
	if (plugins > 1) {
		add("Plugins", plugins);
	}
	const tools = element("div", { className: "rules-tools" });
	form.before(tools);
	tools.append(counts, form);

	// For the rule pages that this list leads to.
	addEventListener("pagehide", () => {
		const { plugin, preset, q, status } = controls;
		const filters = [q.value && `“${q.value.trim()}”`, plugin?.value, preset?.value, status?.selectedIndex > 0 && status.value.replace("-", " ")];
		sessionStorage.setItem(
			remembered,
			JSON.stringify({
				filters: filters.filter(Boolean).join(", "),
				name: listName(),
				paths: getMatched().flatMap((rule) => (rule.link ? [rule.link.pathname] : [])),
				url: `${location.pathname}${new URL(document.URL).search}#rules`,
			}),
		);
	});
}

function showWhereFrom() {
	const { pagePath } = globalThis.gallery;
	const plugin = document.querySelector("dl.details dd a");
	let list;
	try {
		list = JSON.parse(sessionStorage.getItem(remembered));
	} catch {}
	const place = list?.paths.indexOf(pagePath) ?? -1;
	const bar = element("nav", { "aria-label": "Rules list", className: "rules-from" });
	if (place === -1) {
		bar.append(element("a", { href: `${plugin.getAttribute("href")}#rules` }, `All ${plugin.textContent} rules`));
	} else {
		const { filters, name, paths, url } = list;
		bar.append(element("a", { href: url }, `Back to ${filters ? `${name}: ${filters}` : name}`));
		const steps = element("span", {}, `${place + 1} of ${paths.length}`);
		if (place > 0) {
			steps.append(element("a", { href: paths[place - 1], rel: "prev" }, "Previous"));
		}
		if (place < paths.length - 1) {
			steps.append(element("a", { href: paths[place + 1], rel: "next" }, "Next"));
		}
		bar.append(steps);
	}
	document.querySelector(".main-frame").prepend(bar);
}

/** The homepage's six rows are filled in again as you type, never replaced. */
function showExplorer(explorer) {
	const form = explorer.querySelector("form");
	const output = explorer.querySelector("output");
	const more = explorer.querySelector(".explorer-more a");
	const slots = [...explorer.querySelectorAll("li")].map((row) => {
		const [link, about, presets] = row.children;
		return { about, link, presets, row, start: [link.getAttribute("href"), link.textContent, about.innerHTML, presets.textContent] };
	});
	const [searchWord, plugin, preset] = form.elements;
	let rules;

	function show() {
		const wanted = words(searchWord.value);
		const active = wanted.length || plugin.value || preset.value;
		const matched = active
			? rules.filter(
					(rule) =>
						(!plugin.value || rule.plugin === plugin.value) &&
						(!preset.value || rule.presets.includes(preset.value)) &&
						includesAll(rule.text, wanted),
				)
			: rules;
		slots.forEach(({ about, link, presets, row, start: first }, index) => {
			const rule = matched[index];
			row.classList.toggle("empty", !rule);
			const [href, name, description, names] = active && rule ? [rule.path, `${rule.plugin}/${rule.name}`, rule.about, rule.presets.join(", ")] : first;
			if (rule && link.textContent !== name) {
				link.href = href;
				link.textContent = name;
				about.innerHTML = description;
				presets.textContent = names;
			}
			link.tabIndex = rule ? 0 : -1;
		});
		output.textContent = active ? `${matched.length} of ${rules.length} implemented rules` : `${rules.length} implemented rules`;
		const url = new URL("/rules/implementing/", location.href);
		if (searchWord.value) {
			url.searchParams.set("q", searchWord.value);
		}
		if (active) {
			url.searchParams.set("status", "implemented");
		}
		// That list names plugins, and shows only each rule's first preset, so leave the preset to it when they'd disagree.
		if (plugin.value) {
			url.searchParams.set("plugin", plugin.selectedOptions[0].text);
		}
		if (preset.value && matched.every((rule) => rule.presets[0] === preset.value)) {
			url.searchParams.set("preset", preset.value);
		}
		more.href = url.pathname + url.search;
		more.textContent = active && matched.length > slots.length ? "See them in the full list" : "Browse rules";
	}

	let loading;
	const load = () => {
		loading ??= Promise.all([import("./rules.js"), loadAliases()]).then(([module, names]) => {
			rules = module.default.map(([ruleName, path, about, presets]) => {
				const id = path.split("/")[2];
				return {
					about,
					name: ruleName,
					path,
					plugin: id,
					presets,
					text: `${id}/${ruleName} ${about.replace(/<[^>]*>/g, "")} ${names[path] ?? ""}`.toLowerCase(),
				};
			});
		});
		return loading;
	};
	const update = async () => {
		if (!rules) {
			await load();
		}
		show();
	};
	explorer.addEventListener("pointerenter", load, { once: true });
	form.addEventListener("focusin", load, { once: true });
	form.addEventListener("input", update);
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		if (rules && !slots[0].row.classList.contains("empty")) {
			slots[0].link.click();
		}
	});
	if (searchWord.value || plugin.value || preset.value) {
		update();
	}
}

start(() => {
	const explorer = document.querySelector(".explorer");
	if (explorer) {
		showExplorer(explorer);
	} else if (isRulePage()) {
		showWhereFrom();
	} else {
		showList();
	}
});

// Shared by the docs-first themes. Works once however often it's called.
const root = document.documentElement;

/** Runs a theme's changes to the page, then shows what theme.css was hiding until then, even if they failed. */
export function start(change) {
	try {
		tidy();
		change?.();
	} finally {
		root.dataset.kit = "";
	}
}

let tidied = false;
function tidy() {
	if (tidied) {
		return;
	}
	tidied = true;

	// The colors say what the emoji did.
	for (const tab of document.querySelectorAll("main starlight-tabs [role=tab]")) {
		const verdict = /^\s*(❌|✅)\s*/u.exec(tab.textContent);
		if (verdict) {
			tab.dataset.verdict = verdict[1] === "✅" ? "correct" : "incorrect";
			tab.firstChild.data = tab.firstChild.data.replace(/^\s*(❌|✅)\s*/u, "");
			const panel = document.getElementById(tab.hash.slice(1));
			if (panel) {
				panel.dataset.verdict = tab.dataset.verdict;
			}
		}
	}
	for (const cell of document.querySelectorAll("main .sl-markdown-content > table td:nth-child(2)")) {
		if (/^(✅|☑️)/u.test(cell.textContent)) {
			cell.textContent = cell.textContent.replace(/^(✅|☑️)\s*/u, "");
		}
	}

	// Long names of rules break between words, not in the middle of one.
	const title = document.querySelector("main h1#_top");
	if (title && isRulePage()) {
		title.replaceChildren(...breakable(title.textContent));
	}

	// Short code, like --no-fix, stays in one piece.
	for (const code of document.querySelectorAll("main .sl-markdown-content :is(p, li) > code")) {
		if (code.textContent.length < 22) {
			code.classList.add("whole");
		}
	}

	// The site's own link is relative, so it only works from the top level.
	for (const link of document.querySelectorAll('.starlight-sidebar-topics a[href="playground"]')) {
		link.setAttribute("href", "/playground/");
	}
}

export function breakable(name) {
	return name.split(/(?=[A-Z][a-z])/).flatMap((word) => [document.createElement("wbr"), word]);
}

export const isRulePage = () => Boolean(document.querySelector("main dl.details"));

export function element(tag, properties = {}, ...children) {
	const made = document.createElement(tag);
	for (const [key, value] of Object.entries(properties)) {
		if (key in made && key !== "list") {
			made[key] = value;
		} else {
			made.setAttribute(key, value);
		}
	}
	made.append(...children);
	return made;
}

/** Whether every word of the search is somewhere in the text. Case is already gone. */
export const words = (query) => query.toLowerCase().split(/\s+/).filter(Boolean);
export const includesAll = (text, wanted) => wanted.every((word) => text.includes(word));

let aliases;
export function loadAliases() {
	aliases ??= fetch(new URL("aliases.json", import.meta.url)).then((response) => response.json());
	return aliases;
}

/**
 * Puts a filter over the page's list of rules, if it has one.
 * Rows are only ever shown or hidden, and only the ones that change are touched.
 * With selects, there are also menus for plugin, preset and status.
 */
export function filterRules({ highlight = false, selects = false } = {}) {
	const table = document.querySelector('main table[class*="rulesTable"]');
	if (!table) {
		return undefined;
	}
	const rows = [...table.tBodies[0].rows].map((row) => {
		const [name, ...cells] = row.cells;
		const code = name.querySelector("code");
		const last = cells.at(-1);
		return {
			alias: "",
			code,
			link: code.querySelector("a"),
			plugin: cells.length > 1 ? cells[0].textContent.replace(/[()]/g, "") : "",
			preset: last.className.includes("notesCell") ? "" : last.textContent.replace(/[()]/g, ""),
			row,
			shown: true,
			text: `${name.textContent} ${last.className.includes("notesCell") ? last.textContent : ""}`.toLowerCase(),
		};
	});

	const done = rows.filter((rule) => rule.link).length;

	const count = table.previousElementSibling;
	const original = count.textContent;
	const input = element("input", {
		"aria-label": "Search these rules",
		autocomplete: "off",
		name: "q",
		placeholder: "Name, or another linter’s rule",
		spellcheck: false,
		type: "search",
	});
	const output = element("output", {});
	const form = element("form", { className: "rules-filter", role: "search" }, input);
	const menus = {};
	if (selects) {
		const add = (key, label, options) => {
			if (options.length < 2) {
				return;
			}
			const select = element("select", { name: key }, element("option", { value: "" }, "All"));
			select.append(...options.map(([value, text]) => element("option", { value }, text)));
			menus[key] = select;
			form.append(element("label", {}, element("span", {}, label), select));
		};
		const tally = (key) => {
			const totals = new Map();
			for (const rule of rows) {
				if (rule[key]) {
					totals.set(rule[key], (totals.get(rule[key]) ?? 0) + 1);
				}
			}
			return [...totals]
				.sort(([a], [b]) => (a === "none") - (b === "none") || a.localeCompare(b))
				.map(([value, total]) => [value, `${value === "none" ? "No preset" : value} (${total})`]);
		};
		add("plugin", "Plugin", tally("plugin"));
		add("preset", "Preset", tally("preset"));
		if (done && done < rows.length) {
			add("status", "Status", [
				["implemented", `Implemented (${done})`],
				["not-yet", `Not yet (${rows.length - done})`],
			]);
		}
	}
	const clear = element("button", { hidden: true, type: "button" }, "Clear");
	form.append(clear, output);
	const empty = element("p", { className: "rules-empty", hidden: true }, "No rules match. ");
	const again = element("button", { type: "button" }, "Show them all");
	empty.append(again);
	count.replaceWith(form);
	table.after(empty);

	const controls = { q: input, ...menus };
	let names;
	let flagged = [];
	let total = rows.length;

	function apply() {
		const wanted = words(input.value);
		const { plugin, preset, status } = Object.fromEntries(
			Object.entries(menus).map(([key, select]) => [key, select.value]),
		);
		const matched = [];
		const elsewhere = [];
		for (const rule of rows) {
			const known = !wanted.length || includesAll(rule.text, wanted);
			const shown =
				(!plugin || rule.plugin === plugin) &&
				(!preset || rule.preset === preset) &&
				(!status || Boolean(rule.link) === (status === "implemented")) &&
				(known || (rule.alias !== "" && includesAll(rule.alias.toLowerCase(), wanted)));
			if (shown !== rule.shown) {
				rule.shown = shown;
				rule.row.hidden = !shown;
			}
			if (shown) {
				matched.push(rule);
				if (!known) {
					elsewhere.push(rule);
				}
			}
		}
		for (const rule of flagged) {
			delete rule.row.dataset.alias;
		}
		flagged = elsewhere.slice(0, 40);
		for (const rule of flagged) {
			rule.row.dataset.alias = rule.alias
				.split(", ")
				.filter((name) => includesAll(name.toLowerCase(), wanted))
				.join(", ");
		}

		total = matched.length;
		const active = Object.values(controls).some((control) => control.value);
		clear.hidden = !active;
		empty.hidden = total > 0;
		output.textContent = active ? `${total} of ${rows.length} rules` : selects ? `${rows.length} rules` : original;
		if (highlight && globalThis.CSS?.highlights) {
			mark(matched, wanted);
		}
		return matched;
	}

	function mark(matched, wanted) {
		const ranges = [];
		for (const { code } of wanted.length ? matched.slice(0, 60) : []) {
			const node = code.firstElementChild?.firstChild ?? code.firstChild;
			const name = node.data.toLowerCase();
			for (const word of wanted) {
				const start = name.indexOf(word);
				if (start !== -1) {
					ranges.push(new StaticRange({ endContainer: node, endOffset: start + word.length, startContainer: node, startOffset: start }));
				}
			}
		}
		CSS.highlights.set("rules-match", new Highlight(...ranges));
	}

	let saving;
	function save() {
		clearTimeout(saving);
		saving = undefined;
		const url = new URL(location.href);
		for (const [key, control] of Object.entries(controls)) {
			if (control.value) {
				url.searchParams.set(key, control.value);
			} else {
				url.searchParams.delete(key);
			}
		}
		history.replaceState(history.state, "", url);
	}

	let latest;
	function update() {
		latest = apply();
		clearTimeout(saving);
		saving = setTimeout(save, 250);
	}

	async function fetchNames() {
		if (names) {
			return;
		}
		names = await loadAliases();
		for (const rule of rows) {
			rule.alias = (rule.link && names[rule.link.pathname]) || "";
		}
		if (input.value) {
			latest = apply();
		}
	}

	function reset() {
		for (const control of Object.values(controls)) {
			control.value = "";
		}
		update();
		input.focus();
	}

	const params = new URLSearchParams(location.search);
	for (const [key, control] of Object.entries(controls)) {
		control.value = params.get(key) ?? "";
		if (control.selectedIndex === -1) {
			control.value = "";
		}
	}
	latest = apply();
	if (input.value) {
		fetchNames();
	}

	input.addEventListener("focus", fetchNames);
	form.addEventListener("input", update);
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		latest.find((rule) => rule.link)?.link.click();
	});
	clear.addEventListener("click", reset);
	again.addEventListener("click", reset);
	addEventListener("pagehide", () => saving && save());

	return { controls, done, form, getMatched: () => latest, rows, table };
}

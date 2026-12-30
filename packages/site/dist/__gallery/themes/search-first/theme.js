import "../../kits/product/kit.mjs";

const linters = { B: "Biome", D: "Deno", E: "ESLint", M: "Markdownlint", O: "Oxlint", S: "Stylelint" };
const root = document.documentElement;
const limit = 7;
let loading;

const squash = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const shortened = { arg: "argument", func: "function", param: "parameter", var: "variable" };
const words = (text) => text.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().match(/[a-z0-9]+/g) ?? [];

// rules.json has every rule on the site: its name, what it does, and its equivalents. Names alone are rules that aren't built yet.
function load() {
	loading ??= fetch(new URL("rules.json", import.meta.url))
		.then((response) => response.json())
		.then((entries) =>
			entries.map(([id, about = "", ...others]) => {
				const [plugin, name] = id.split("/");
				const equivalents = others.map((other) => ({ base: squash(other.slice(1).split("/").at(-1)), id: other.slice(1), linter: linters[other[0]], short: squash(other.slice(1)) }));
				return { about, equivalents, id, name: squash(name), plugin, words: words([name, about, ...others.map((other) => other.slice(1))].join(" ")) };
			}),
		);
	return loading;
}

const closeness = (text, query) => (text === query ? 100 : text.startsWith(query) ? 80 - Math.min(20, (text.length - query.length) / 2) : query.length > 2 && text.includes(query) ? 45 : 0);

function rank(rules, text) {
	const [, plugin, rest] = /^([a-z-]+)\/(.*)$/i.exec(text.trim()) ?? [];
	const known = plugin && rules.some((rule) => rule.plugin === plugin.toLowerCase());
	const query = squash(known ? rest : text);
	// The words that most linters start their rules' names with say nothing about what the rule is.
	const parts = words(text).filter((word) => !["a", "consistent", "eslint", "no", "of", "prefer", "require", "the", "typescript"].includes(word)).map((word) => word.replace(/(?<=..)s$/, "")).map((word) => shortened[word] ?? word);
	// In a whole name like prefer-const, "const" isn't the start of "constructor".
	const isPart = (word, part) => word.startsWith(part) && (!text.includes("-") || word.length - part.length < 5);
	return rules
		.map((rule) => {
			let score = (!known || rule.plugin === plugin.toLowerCase()) && (query || known) ? closeness(rule.name, query) || (known && !query ? 10 : 0) : 0;
			let via;
			for (const equivalent of query ? rule.equivalents : []) {
				const found = Math.max(closeness(equivalent.short, query), closeness(equivalent.base, query)) - (equivalent.linter === "ESLint" ? 1 : 6);
				if (found > score) {
					score = found;
					via = equivalent;
				}
			}
			if (!score && parts.length && parts.every((part) => rule.words.some((word) => isPart(word, part)))) {
				score = parts.every((part) => words(rule.id).some((word) => isPart(word, part))) ? 30 : 15;
			}
			return { rule, score: score && !rule.about ? Math.max(1, score - 35) : score, via };
		})
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score || a.rule.name.length - b.rule.name.length || a.rule.id.localeCompare(b.rule.id));
}

const make = (tag, className, text) => {
	const element = document.createElement(tag);
	element.className = className ?? "";
	if (text) {
		element.textContent = text;
	}
	return element;
};

function option({ rule, via }) {
	const item = make("a", "k-option");
	item.href = rule.about ? `/rules/${rule.id.toLowerCase()}/` : `/rules/${rule.plugin}/`;
	const line = item.appendChild(make("span", "k-line"));
	line.append(make("b", "", rule.id));
	const other = via ?? rule.equivalents.find(({ linter }) => linter === "ESLint");
	if (other) {
		line.append(make("span", "k-via", `${other.linter}: ${other.id}`));
	}
	item.append(make("span", "k-about", rule.about || "Not implemented yet"));
	return item;
}

// The site closes its search again on any click outside it, so this waits for the one that asked for it to end.
async function searchDocs(text) {
	await new Promise((resolve) => setTimeout(resolve));
	document.querySelector("site-search [data-open-modal]").click();
	const fill = () => {
		const input = document.querySelector("#starlight__search input");
		if (input) {
			input.value = text;
			input.dispatchEvent(new Event("input", { bubbles: true }));
			input.focus();
		}
		return !!input;
	};
	if (!fill()) {
		const observer = new MutationObserver(() => fill() && observer.disconnect());
		observer.observe(document.getElementById("starlight__search"), { childList: true, subtree: true });
	}
}

function start(form, number) {
	const input = form.querySelector("input");
	const popup = form.appendChild(make("div", "k-popup"));
	const list = popup.appendChild(make("div", "k-options"));
	const status = form.appendChild(make("p", "sr-only"));
	let active = -1;
	let latest = "";

	popup.hidden = true;
	status.role = "status";
	list.id = `k-options-${number}`;
	list.role = "listbox";
	list.ariaLabel = "Rules";
	input.role = "combobox";
	input.setAttribute("aria-autocomplete", "list");
	input.setAttribute("aria-controls", list.id);
	input.ariaExpanded = "false";

	const options = () => [...list.children].filter((child) => child.role === "option");
	const show = (shown) => {
		popup.hidden = !shown;
		input.ariaExpanded = `${shown}`;
	};
	const activate = (index) => {
		const items = options();
		items[active]?.setAttribute("aria-selected", "false");
		active = index;
		items[active]?.setAttribute("aria-selected", "true");
		items[active]?.scrollIntoView({ block: "nearest" });
		if (items[active]) {
			input.setAttribute("aria-activedescendant", items[active].id);
		} else {
			input.removeAttribute("aria-activedescendant");
		}
	};
	const update = async () => {
		const text = input.value.trim();
		latest = text;
		if (!text) {
			show(false);
			return;
		}
		const found = rank(await load(), text);
		if (latest !== text) {
			return;
		}
		const docs = make("a", "k-option k-docs", `Search all the docs for “${text}”`);
		docs.href = "/rules/";
		docs.addEventListener("click", (event) => {
			event.preventDefault();
			show(false);
			searchDocs(text);
		});
		list.replaceChildren(...found.slice(0, limit).map(option), docs);
		if (!found.length) {
			list.prepend(make("p", "k-none", `No rule matches “${text}”.`));
		}
		for (const [index, item] of options().entries()) {
			item.id = `${list.id}-${index}`;
		}
		for (const [index, item] of [...list.querySelectorAll(".k-option")].entries()) {
			item.id = `${list.id}-${index}`;
			item.role = "option";
			item.tabIndex = -1;
			item.ariaSelected = "false";
		}
		status.textContent = `${found.length} ${found.length === 1 ? "rule" : "rules"} found`;
		active = -1;
		activate(0);
		show(true);
	};

	input.addEventListener("pointerenter", load, { once: true });
	input.addEventListener("focus", load, { once: true });
	input.addEventListener("focus", () => list.childElementCount && input.value.trim() && show(true));
	input.addEventListener("input", update);
	input.addEventListener("keydown", (event) => {
		const count = options().length;
		if (event.key === "Escape" && !popup.hidden) {
			event.preventDefault();
			show(false);
		} else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !popup.hidden && count) {
			event.preventDefault();
			activate((active + (event.key === "ArrowDown" ? 1 : -1) + count) % count);
		}
	});
	form.addEventListener("submit", async (event) => {
		event.preventDefault();
		if (!input.value.trim()) {
			input.focus();
			return;
		}
		if (popup.hidden || latest !== input.value.trim()) {
			await update();
			return;
		}
		options()[Math.max(active, 0)]?.click();
	});
	form.addEventListener("focusout", (event) => {
		if (!form.contains(event.relatedTarget)) {
			show(false);
		}
	});
	popup.addEventListener("pointerdown", (event) => event.preventDefault());
}

const large = document.querySelector(".k-find-large");
if (large) {
	start(large, 0);
} else {
	const search = document.querySelector("site-search");
	const form = make("form", "k-find");
	form.setAttribute("role", "search");
	form.action = "/rules/";
	form.innerHTML = '<div class="k-field"><input type="text" aria-label="Find a rule by its name, what it does, or its ESLint name" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Find a rule"><button aria-label="Search"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"/></svg></button></div>';
	search.before(form);
	start(form, 0);
}
root.dataset.readySearchFirst = "";

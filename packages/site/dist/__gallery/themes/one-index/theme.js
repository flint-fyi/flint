import { inline, keepMenu, make, openExamples, path, refine, root, rule, rulesOf, underlineReports, writeMessages } from "../../kits/blueprint/kit.js";

refine(openExamples);
keepMenu();
underlineReports().then(writeMessages);

const html = (tag, className, content) => make(tag, { className, innerHTML: content });
const cells = ({ about = "", name, presets = [], where = "" }) => [make("span", { className: "i-name", textContent: name }), html("span", "i-about", about), make("span", { className: "i-where", textContent: where }), make("span", { className: "i-presets", textContent: presets.join(", ") })];

/* Any other page: the rows on both sides of this one */

async function neighbors() {
	const frame = document.querySelector(".main-frame");
	let list = [];
	if (rule) {
		const where = document.querySelector(".sl-markdown-content > .details a")?.textContent.trim();
		list = (await rulesOf(rule.plugin)).map((entry) => ({ ...entry, where }));
	} else {
		const seen = new Set();
		for (const link of document.querySelectorAll("#starlight__sidebar .top-level a[href^='/']")) {
			const href = link.getAttribute("href");
			if (!seen.has(href)) {
				seen.add(href);
				list.push({ href, name: link.textContent.trim(), where: link.closest("details")?.querySelector("summary").textContent.trim() });
			}
		}
	}
	const at = list.findIndex(({ href }) => href === path);
	const side = Math.min(3, Math.floor((list.length - 1) / 2));
	const near = (offsets) => offsets.map((offset) => list.at((at + offset) % list.length));
	const rows = (className, entries) =>
		make("nav", {}, make("ul", { className: `i-rows ${className}` }, ...entries.map((entry) => make("li", {}, make("a", { className: "i-row", href: entry.href }, ...cells(entry))))));
	const offsets = at < 0 ? [] : Array.from({ length: side }, (_, index) => index + 1);
	// A plugin with only a few rules has the pages it's in above it instead.
	const parents = rule ? [{ href: "/", name: "Flint" }, { href: "/rules/", name: "Rules" }, { href: `/rules/${rule.plugin}/`, name: list[0]?.where, where: "Plugin" }].slice(offsets.length) : [];
	const above = rows("i-above", [...parents, ...near(offsets.map((offset) => -offset).reverse())]);
	const below = rows("i-below", near(offsets));
	above.setAttribute("aria-label", "Before this page");
	below.setAttribute("aria-label", "After this page");
	frame.prepend(above);
	if (offsets.length > 0) {
		frame.append(below);
	}
}

if (root.hasAttribute("data-has-sidebar") && document.querySelector(".main-frame")) {
	neighbors().finally(() => {
		root.dataset.readyOneIndex = "";
	});
}

// The site marks the top of the page in its contents only once something scrolls past.
const contents = [...document.querySelectorAll(".right-sidebar-panel a")];
if (scrollY < 100 && contents.length > 0 && !contents.some((link) => link.hasAttribute("aria-current"))) {
	contents[0].setAttribute("aria-current", "true");
}

/* The index */

const index = document.querySelector(".i-index");

const roles = [["key", /7FDBCA|C792EA|CAECE6|E2817F|FF6363/], ["punct", /D9F5DD|FFD700|DA70D6|179FFF/], ["string", /ECC48D|C789D6|FF869A/], ["name", /82AAFF|FAF39F/], ["type", /C5E478|FFCB8B/], ["number", /F78C6C|FF6A83/], ["comment", /919F9F|889FB2|637777/]];

// The first example in a panel of a rule's page, in this page's own kind of code block. What Flint reports in it is underlined.
function readExample(block, reports = []) {
	const code = make("code");
	let offset = 0;
	const lines = [...block.querySelectorAll(".ec-line > .code")];
	for (const [number, line] of lines.entries()) {
		if (number > 0) {
			code.append("\n");
			offset += 1;
		}
		const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const colored = walker.currentNode.parentElement.closest("[style*='--0']")?.getAttribute("style") ?? "";
			const role = roles.find(([, colors]) => colors.test(colored))?.[0];
			let rest = walker.currentNode.data.replace(/\n$/, "");
			while (rest) {
				const report = reports.find(([begin, end]) => offset >= begin && offset < end);
				const next = Math.min(rest.length, ...reports.flat().filter((point) => typeof point === "number" && point > offset).map((point) => point - offset));
				const piece = make("span", { className: role ? `s-${role}` : "", textContent: rest.slice(0, next) });
				if (report && !(rest.trim() === "" && !code.lastElementChild?.matches(".k-squiggle"))) {
					if (code.lastChild?.className === "k-squiggle") {
						code.lastChild.append(piece);
					} else {
						code.append(make("span", { className: "k-squiggle" }, piece));
					}
				} else {
					code.append(piece);
				}
				offset += next;
				rest = rest.slice(next);
			}
		}
	}
	return make("pre", { className: "k-code", tabIndex: 0 }, code);
}

async function readRow(details, { href, name, plugin }) {
	const open = make("div", { className: "i-open" });
	const response = await fetch(href);
	const page = new DOMParser().parseFromString(await response.text(), "text/html");
	for (const popup of page.querySelectorAll(".twoslash-popup-container")) {
		popup.remove();
	}
	if (plugin) {
		const [, slug] = /\/([\w-]+)\/$/.exec(href);
		const marks = await fetch(new URL(`../../kits/blueprint/marks/${plugin}.json`, import.meta.url)).then((found) => (found.ok ? found.json() : {})).catch(() => ({}));
		for (const [number, title] of [[0, "Incorrect"], [1, "Correct"]]) {
			const block = page.querySelector(`#tab-panel-0-${number} pre`);
			if (block) {
				const [length, ...found] = (number === 0 && marks[slug]?.x[0]) || [0];
				const source = [...block.querySelectorAll(".ec-line > .code")].map((line) => line.textContent.replace(/\n$/, "")).join("\n");
				const reports = source.length === length ? found : [];
				const messages = [...new Set(reports.map(([, , message]) => marks[slug].m[message]))];
				open.append(make("div", {}, make("h3", { textContent: title }), readExample(block, reports.map(([begin, end]) => [begin, end])), ...messages.map((message) => make("p", { className: "k-message" }, ...inline(message)))));
			}
		}
	}
	if (open.childElementCount === 0) {
		const paragraphs = [...page.querySelectorAll(".sl-markdown-content > p")].filter((paragraph) => paragraph.textContent.trim()).slice(0, 2);
		if (paragraphs.length > 0) {
			open.append(make("div", { className: "i-start" }, ...paragraphs.map((paragraph) => make("p", { textContent: paragraph.textContent.trim() }))));
		}
	}
	open.append(make("p", {}, make("a", { className: "sl-link-button not-content primary", href, textContent: `${plugin ? "Read about" : "Open"} ${name}` })));
	details.append(open);
}

function startIndex() {
	const list = index.querySelector(".i-rows");
	const more = index.querySelector(".i-more");
	const none = index.querySelector(".i-none");
	const input = index.querySelector("input");
	const kinds = [...index.querySelectorAll("[data-kind]")];
	const letters = [...index.querySelectorAll("nav a")];
	let loading;
	let rows = [];

	const load = async () => {
		const response = await fetch(new URL("entries.json", import.meta.url));
		const { entries, plugins } = await response.json();
		const there = [...list.children];
		const seen = new Set();
		rows = entries.map(([name, about, place, last], number) => {
			const isRule = Array.isArray(last);
			const entry = isRule ? { about, href: `/rules/${place}/${name.toLowerCase()}/`, kind: "Rule", name, plugin: place, presets: last, where: plugins[place] } : { about, href: last, kind: place, name, where: place };
			const element = there[number] ?? make("li", {}, make("details", { name: "index" }, make("summary", {}, ...cells(entry))));
			const letter = name[0].toLowerCase();
			if (!seen.has(letter) && letter !== "a") {
				element.id = `index-${letter}`;
			}
			seen.add(letter);
			return { element, entry, letter, words: `${name} ${about} ${entry.where}`.toLowerCase().replace(/<[^>]+>/g, "") };
		});
	};
	const ready = () => (loading ??= load());

	// Rows after the first few are made when something asks for them.
	const showAll = async () => {
		await ready();
		if (!more.hidden) {
			more.hidden = true;
			list.append(...rows.slice(list.childElementCount).map(({ element }) => element));
		}
	};

	const filter = async () => {
		await showAll();
		const kind = kinds.find((button) => button.getAttribute("aria-pressed") === "true").dataset.kind;
		const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
		const left = new Set();
		for (const row of rows) {
			const shown = (!kind || row.entry.kind === kind) && words.every((word) => row.words.includes(word));
			row.element.hidden = !shown;
			if (shown) {
				left.add(row.letter);
			}
		}
		none.hidden = left.size > 0;
		for (const link of letters) {
			link.setAttribute("aria-disabled", String(!left.has(link.textContent.toLowerCase())));
		}
		const top = index.getBoundingClientRect().top + scrollY - Number.parseFloat(getComputedStyle(index.firstElementChild).top);
		if (scrollY > top) {
			scrollTo({ behavior: "instant", top });
		}
	};

	more.firstElementChild.addEventListener("click", async () => {
		const next = list.childElementCount;
		await showAll();
		list.children[next].querySelector("summary").focus({ preventScroll: true });
	});
	for (const button of kinds) {
		button.addEventListener("click", () => {
			for (const other of kinds) {
				other.setAttribute("aria-pressed", String(other === button));
			}
			filter();
		});
	}
	input.addEventListener("input", filter);
	index.querySelector("nav").addEventListener("click", async (event) => {
		const link = event.target.closest("a");
		if (link) {
			event.preventDefault();
			await showAll();
			const row = rows.find(({ element, letter }) => letter === link.textContent.toLowerCase() && !element.hidden);
			row?.element.scrollIntoView({ behavior: "instant", block: "start" });
			row?.element.querySelector("summary").focus({ preventScroll: true });
		}
	});
	list.addEventListener(
		"toggle",
		async ({ target }) => {
			if (target.open && target.childElementCount === 1 && !target.dataset.reading) {
				target.dataset.reading = "";
				await ready();
				await readRow(target, rows.find(({ element }) => element === target.parentElement).entry);
			}
		},
		true,
	);
}
if (index) {
	startIndex();
}

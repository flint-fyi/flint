import { linkNeighbors, make, openExamples, path, plugin, refine, root, rule, rulesOf, underlineReports, writeMessages } from "../../kits/blueprint/kit.js";

refine(openExamples);
linkNeighbors();
underlineReports().then(writeMessages);

const guides = [["About Flint", "/about/"], ["CLI", "/cli/"], ["Configuration", "/configuration/"], ["Glossary", "/glossary/"], ["FAQs", "/faqs/"], ["Playground", "/playground/"], ["Blog", "/blog/"], ["Contributing", "/project/contributing/"], ["Development", "/project/development/"]];
const title = document.querySelector("h1")?.textContent.trim() ?? "Flint";
const sections = [...document.querySelectorAll(".sl-markdown-content h2[id], .k-home [id] > h2")].map((heading) => ({ heading, id: heading.id || heading.parentElement.id, name: heading.textContent.trim() }));

/* The button that says where you are */

const here = make("span", { textContent: sections.length > 0 && !rule ? "On this page" : title });
const button = make("button", { className: "f-here", type: "button" }, here);
button.insertAdjacentHTML("beforeend", '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2.5 9 4.5-4.5L11.5 9"/></svg>');
const start = document.querySelector(".k-home") ? "Every rule" : title;

function name(index) {
	here.textContent = index < 0 ? start : sections[index].name;
	button.setAttribute("aria-label", `${here.textContent}. Open the contents and every rule`);
	for (const [at, link] of [...(panel?.querySelectorAll('[data-list="page"] a') ?? [])].entries()) {
		if (at === index) {
			link.setAttribute("aria-current", "true");
		} else {
			link.removeAttribute("aria-current");
		}
	}
}

let current = -1;
const place = () => {
	const edge = innerHeight * 0.45;
	const next = sections.findLastIndex(({ heading }) => heading.getBoundingClientRect().top < edge);
	if (next !== current) {
		current = next;
		name(current);
	}
};
const observer = new IntersectionObserver(place, { rootMargin: "100000px 0px -55% 0px" });
for (const { heading } of sections) {
	observer.observe(heading);
}

/* What it opens. It's made the first time it's needed. */

let panel;
let list;
let count;
let heading;
let filter;
let shown = [];

function show() {
	const words = filter.value.trim().toLowerCase();
	const found = shown.filter(({ slug }) => slug.includes(words.replaceAll(" ", "")));
	list.replaceChildren(
		...found.map(({ href, name: text }) => {
			const link = make("a", { href, textContent: text, title: text });
			if (href === path) {
				link.setAttribute("aria-current", "page");
			}
			return make("li", {}, link);
		}),
	);
	count.textContent = `${found.length} ${found.length === 1 ? "rule" : "rules"}`;
}

async function choose({ id, name: text }) {
	for (const other of panel.querySelectorAll("button[data-plugin]")) {
		other.setAttribute("aria-pressed", String(other.dataset.plugin === id));
	}
	heading.textContent = text;
	heading.href = `/rules/${id}/`;
	filter.placeholder = `Filter ${text} rules`;
	filter.setAttribute("aria-label", filter.placeholder);
	const rules = await rulesOf(id);
	if (heading.href.endsWith(`/rules/${id}/`)) {
		shown = rules;
		show();
		const link = list.querySelector("[aria-current]");
		list.scrollTop = link ? link.offsetTop - list.offsetTop - list.clientHeight / 2 : 0;
	}
}

const links = (items) => items.map(([text, href]) => {
	const link = make("a", { href, textContent: text });
	if (href === path) {
		link.setAttribute("aria-current", "true");
	}
	return make("li", {}, link);
});

async function build() {
	const response = await fetch(new URL("../../kits/blueprint/plugins.json", import.meta.url));
	const plugins = (await response.json()).filter(({ done }) => done > 0).map((entry) => ({ ...entry, name: entry.name.replace(" (and JavaScript)", "") }));
	const group = (text, items, kind) => {
		const container = make("ul", {}, ...items);
		container.dataset.list = kind;
		return items.length > 0 ? [make("h2", { textContent: text }), container] : [];
	};
	const pageLinks = group("On this page", links(sections.map(({ id, name: text }) => [text, `#${id}`])), "page");
	const guideLinks = group("Guides", links(guides), "guides");
	const pluginButtons = group("Rules", plugins.map((entry) => {
		const choice = make("button", { onclick: () => choose(entry), type: "button" }, entry.name, make("small", { textContent: entry.done }));
		choice.dataset.plugin = entry.id;
		return make("li", {}, choice);
	}), "plugins");
	list = make("ul");
	count = make("span");
	count.setAttribute("role", "status");
	heading = make("a");
	filter = make("input", { autocomplete: "off", oninput: show, spellcheck: false, type: "search" });
	const isGuide = !path.startsWith("/rules/") && path !== "/";
	panel.append(
		make("nav", { className: "f-places" }, ...pageLinks, ...(isGuide ? [...guideLinks, ...pluginButtons] : [...pluginButtons, ...guideLinks])),
		make("section", { className: "f-rules" }, make("header", {}, heading, count), list, filter),
	);
	panel.querySelector(".f-places").setAttribute("aria-label", "Site");
	panel.addEventListener("click", ({ target }) => {
		if (target.closest('a[href^="#"]')) {
			panel.hidePopover();
		}
	});
	filter.addEventListener("keydown", (event) => {
		if (event.key === "Enter") {
			list.querySelector("a")?.click();
		}
	});
	await choose(plugins.find(({ id }) => id === plugin) ?? plugins.find(({ id }) => id === "ts"));
	name(current);
}

try {
	panel = make("div", { className: "f-panel", id: "f-panel", popover: "auto" });
	document.body.append(panel);
	button.popoverTargetElement = panel;
	button.setAttribute("aria-expanded", "false");
	let built;
	panel.addEventListener("toggle", ({ newState }) => {
		button.setAttribute("aria-expanded", String(newState === "open"));
	});
	panel.addEventListener("beforetoggle", ({ newState }) => {
		if (newState === "open") {
			built ??= build();
		}
	});
	document.querySelector("header.header > .header").append(button);
	name(-1);
	place();
} finally {
	root.dataset.readyFloatingBar = "";
}

/* Languages in the big sample */

const tabs = [...document.querySelectorAll(".f-tabs button")];
function select(tab) {
	for (const other of tabs) {
		const selected = other === tab;
		other.setAttribute("aria-selected", String(selected));
		other.tabIndex = selected ? 0 : -1;
		document.getElementById(other.getAttribute("aria-controls")).hidden = !selected;
	}
}
for (const [index, tab] of tabs.entries()) {
	tab.addEventListener("click", () => select(tab));
	tab.addEventListener("keydown", (event) => {
		const next = { ArrowLeft: index - 1, ArrowRight: index + 1, End: tabs.length - 1, Home: 0 }[event.key];
		if (next !== undefined) {
			event.preventDefault();
			event.stopPropagation();
			const chosen = tabs.at(next % tabs.length);
			select(chosen);
			chosen.focus();
		}
	});
}

/* The gallery's own bar is in the same place, so this one goes over it while it's there. */

function lift() {
	const bar = document.querySelector("gallery-bar")?.shadowRoot?.querySelector(".bar");
	if (bar) {
		const move = () => root.style.setProperty("--lift", bar.hidden ? "0rem" : "3.25rem");
		new MutationObserver(move).observe(bar, { attributeFilter: ["hidden"] });
		move();
	}
}
if (document.querySelector("gallery-bar")) {
	lift();
} else {
	const waiting = new MutationObserver(() => {
		if (document.querySelector("gallery-bar")) {
			waiting.disconnect();
			lift();
		}
	});
	waiting.observe(document.body, { childList: true });
}

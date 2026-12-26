import { element, isHome, markReports, rule, tabList } from "../../kits/demo/kit.js";

const root = document.documentElement;

function chooseLanguages() {
	const list = document.querySelector(".l-names");
	const play = document.querySelector(".l-play");
	let timer;
	const stop = () => {
		clearInterval(timer);
		timer = undefined;
		play.setAttribute("aria-pressed", "false");
	};
	const { choose, tabs } = tabList(list, ({ dataset }) => {
		root.dataset.language = dataset.choose;
		history.replaceState(history.state, "", `${location.pathname}${location.search}#${dataset.choose}`);
	});
	const next = () => {
		if (!document.hidden) {
			choose(tabs[(tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true") + 1) % tabs.length]);
		}
	};
	play.addEventListener("click", () => {
		if (timer) {
			stop();
			return;
		}
		play.setAttribute("aria-pressed", "true");
		next();
		timer = setInterval(next, 4000);
	});
	list.addEventListener("pointerdown", stop);
	list.addEventListener("keydown", stop);
	const open = () => {
		const linked = tabs.find(({ dataset }) => dataset.choose === location.hash.slice(1));
		if (linked) {
			choose(linked);
		}
	};
	addEventListener("hashchange", open);
	open();
}

// [name, hue, plugins]: the same groups and hues as theme.css.
const languages = [
	["TypeScript", 92, ["ts", "browser", "flint", "node", "vitest"]],
	["JSX", 195, ["jsx", "next", "react", "solid"]],
	["JSON", 122, ["json", "package-json"]],
	["Markdown", 300, ["md", "changesets"]],
	["YAML", 352, ["yaml"]],
	["CSS", 255, ["css"]],
	["Astro", 58, ["astro"]],
	["Svelte", 28, ["svelte"]],
	["Vue", 155, ["vue", "nuxt"]],
	["Every language", undefined, ["spelling"]],
];

function groupSidebar() {
	const list = document.querySelector("#starlight__sidebar .top-level");
	const items = new Map([...(list?.querySelectorAll('ul a[href^="/rules/"]') ?? [])].map((link) => [link.pathname.split("/")[2], link.closest("li")]));
	const known = languages.flatMap(([, , plugins]) => plugins);
	if (!items.has("ts") || known.some((id) => !items.has(id))) {
		return;
	}
	const old = [...items].filter(([id]) => known.includes(id)).map(([, item]) => item.closest("details").closest("li"));
	const here = location.pathname.split("/")[2];
	const groups = languages.map(([name, hue, plugins]) => {
		const swatch = element("span", { className: "l-swatch" });
		if (hue === undefined) {
			swatch.style.setProperty("--in", "var(--muted)");
		} else {
			swatch.style.setProperty("--h", hue);
		}
		const moved = plugins.map((id) => items.get(id));
		const alone = moved.length === 1 && hue !== undefined;
		const title = alone ? element("a", { className: "l-language", href: `/rules/${plugins[0]}/` }, swatch, name) : element("p", { className: "l-language" }, swatch, name);
		if (alone && here === plugins[0]) {
			title.setAttribute("aria-current", rule ? "true" : "page");
		}
		const group = element("li", { className: "l-group" }, title, alone ? undefined : element("ul", {}, ...moved));
		group.toggleAttribute("data-current", plugins.includes(here));
		return group;
	});
	list.append(...groups);
	for (const item of new Set(old)) {
		item.remove();
	}
	for (const id of [here]) {
		const link = items.get(id)?.querySelector("a");
		if (link && rule) {
			link.setAttribute("aria-current", "true");
		}
	}
}

try {
	if (isHome) {
		chooseLanguages();
	} else {
		groupSidebar();
	}
} finally {
	root.setAttribute("data-ready-every-language", "");
}
await markReports();

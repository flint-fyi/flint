import { element, inline, isHome, loadRules, markReports, rule } from "../../kits/demo/kit.js";

let loading;
const load = () => (loading ??= loadRules());

// Arrow keys go to the nearest tile that way, and the reading line follows the pointer and the keyboard.
function explore(field, read) {
	const tiles = [...field.querySelectorAll(".t-tiles a")];
	for (const list of field.querySelectorAll(".t-tiles")) {
		list.setAttribute("role", "menu");
		list.setAttribute("aria-label", `${list.closest("[data-plugin]").dataset.plugin} rules`);
	}
	for (const tile of tiles) {
		tile.setAttribute("role", "menuitem");
	}
	let now;
	let places;
	const choose = (tile) => {
		if (tile === now) {
			return;
		}
		now?.removeAttribute("data-now");
		now = tile;
		tile?.setAttribute("data-now", "");
		read(tile);
	};
	const focus = (tile) => {
		for (const other of tiles) {
			if (other.tabIndex === 0) {
				other.tabIndex = -1;
			}
		}
		tile.tabIndex = 0;
		tile.focus();
	};
	field.addEventListener("pointerover", (event) => {
		const tile = event.target.closest(".t-tiles a");
		if (tile && event.pointerType !== "touch") {
			choose(tile);
		}
	});
	field.addEventListener("focusin", (event) => {
		const tile = event.target.closest(".t-tiles a");
		if (tile?.matches(":focus-visible")) {
			choose(tile);
		}
	});
	// With a finger there's no pointing first, so the first tap reads a tile and the second opens it.
	let touched = false;
	field.addEventListener("pointerdown", (event) => (touched = event.pointerType === "touch"));
	field.addEventListener("click", (event) => {
		const tile = event.target.closest(".t-tiles a");
		if (tile && touched && tile !== now) {
			event.preventDefault();
			choose(tile);
		}
	});
	new ResizeObserver(() => (places = undefined)).observe(field);
	field.addEventListener("keydown", (event) => {
		const [x, y] = { ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1] }[event.key] ?? [];
		const from = event.target.closest(".t-tiles a");
		if (x === undefined || !from || event.metaKey || event.ctrlKey || event.altKey) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		places ??= new Map(tiles.map((tile) => [tile, tile.getBoundingClientRect()]).map(([tile, box]) => [tile, [box.x + scrollX + box.width / 2, box.y + scrollY + box.height / 2]]));
		const [left, top] = places.get(from);
		let best;
		let closest = Infinity;
		for (const [tile, [otherLeft, otherTop]] of places) {
			const [across, down] = [otherLeft - left, otherTop - top];
			const along = across * x + down * y;
			const aside = Math.abs(across * y) + Math.abs(down * x);
			const distance = along + aside * 4;
			if (along > 2 && distance < closest) {
				[best, closest] = [tile, distance];
			}
		}
		if (best) {
			focus(best);
		}
	});
	return { choose, tiles };
}

function everyRule() {
	const field = document.querySelector(".t-field");
	const groups = field.querySelector(".t-groups");
	const reading = field.querySelector(".t-reading");
	const buttons = [...field.querySelectorAll(".t-presets button")];
	const input = document.querySelector(".t-search input");
	const names = buttons.map((button) => button.textContent);
	const facts = new Map();
	let found;
	let turn = 0;

	const bits = () => buttons.reduce((sum, button) => (button.getAttribute("aria-pressed") === "true" ? sum | Number(button.dataset.bit) : sum), 0);
	const say = (title, text) => reading.replaceChildren(element("b", {}, ...[title].flat()), element("span", {}, ...inline(text)));
	const summary = () => {
		if (found) {
			const [first] = found;
			say(found.length === 1 ? "1 rule matches" : `${found.length || "No"} rules match`, first ? `Press Enter for ${first.getAttribute("aria-label")}, or pick a colored tile.` : "Try part of a rule’s name, a plugin or a word from its description.");
			return;
		}
		say(`${tiles.length} rules, a tile for each`, `${tiles.filter((tile) => tile.hasAttribute("data-on")).length} are on with these presets. Pick a tile to read about its rule.`);
	};
	const { choose, tiles } = explore(groups, async (tile) => {
		const own = ++turn;
		if (!tile) {
			summary();
			return;
		}
		const id = tile.getAttribute("aria-label");
		const mask = Number(tile.dataset.in);
		const presets = names.filter((_name, index) => mask & Number(buttons[index].dataset.bit)).join(", ") || "not in a preset";
		const title = [element("a", { href: tile.getAttribute("href"), tabIndex: -1, textContent: id }), " ", element("i", { textContent: presets })];
		if (!facts.size) {
			say(title, "");
			await remember();
		}
		if (own === turn) {
			say(title, facts.get(id));
		}
	});
	tiles[0].tabIndex = 0;

	async function remember() {
		const data = await load();
		for (const plugin of data.plugins) {
			for (const [name, about] of plugin.rules) {
				facts.set(`${plugin.id}/${name}`, about);
			}
		}
	}

	for (const button of buttons) {
		button.addEventListener("click", () => {
			button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
			const on = bits();
			for (const tile of tiles) {
				tile.toggleAttribute("data-on", Boolean(Number(tile.dataset.in) & on));
			}
			choose();
			summary();
		});
	}
	groups.addEventListener("pointerleave", () => {
		if (!groups.contains(document.activeElement)) {
			choose();
		}
	});
	input.addEventListener("input", async () => {
		if (!facts.size) {
			await remember();
		}
		const words = input.value.toLowerCase().split(/[\s/]+/).filter(Boolean);
		const matches = (tile) => {
			const id = tile.getAttribute("aria-label");
			const all = `${id} ${facts.get(id)}`.toLowerCase();
			return words.every((word) => all.includes(word));
		};
		found = words.length ? tiles.filter(matches) : undefined;
		// A match in the name is a better first result than one in the description.
		found?.sort((a, b) => Number(words.every((word) => b.getAttribute("aria-label").toLowerCase().includes(word))) - Number(words.every((word) => a.getAttribute("aria-label").toLowerCase().includes(word))));
		const lit = new Set(found);
		groups.classList.toggle("t-finding", Boolean(found));
		for (const tile of tiles) {
			tile.toggleAttribute("data-found", lit.has(tile));
		}
		choose();
		summary();
	});
	input.addEventListener("keydown", (event) => {
		if (event.key === "Enter" && found?.length) {
			location.assign(found[0].href);
		}
	});
	(globalThis.requestIdleCallback ?? setTimeout)(() => void remember());
}

// How many rules each plugin has, to save their place while they load.
const counts = { astro: 2, browser: 17, changesets: 3, css: 1, flint: 14, json: 3, jsx: 43, md: 16, node: 11, "package-json": 93, spelling: 1, svelte: 1, ts: 302, vitest: 14, vue: 1, yaml: 10 };

async function pluginTiles() {
	const plugin = rule?.plugin ?? /^\/rules\/([\w-]+)\/$/.exec(globalThis.gallery.pagePath)?.[1];
	const title = document.querySelector("h1#_top");
	const count = counts[plugin];
	if (!title || !(count > 1)) {
		return;
	}
	const narrow = innerWidth < 800;
	const columns = narrow ? (count > 100 ? 30 : 20) : count > 100 ? 44 : 32;
	const tiles = element("div", { className: "t-tiles" });
	const line = element("p", { className: "t-page-line" });
	const strip = element("nav", { ariaLabel: "Rules in this plugin", className: "t-page not-content", data: { plugin } }, tiles, line);
	strip.style.setProperty("--columns", columns);
	strip.style.setProperty("--rows", Math.ceil(count / columns));
	title.before(strip);
	const { plugins } = await load();
	const { name: pluginName, rules } = plugins.find(({ id }) => id === plugin);
	const here = rules.findIndex(([name]) => name.toLowerCase() === rule?.slug);
	const link = ([name], text) => element("a", { href: `/rules/${plugin}/${name.toLowerCase()}/`, textContent: text ?? name });
	tiles.append(
		...rules.map((each, index) => {
			const tile = link(each, "");
			tile.setAttribute("aria-label", each[0]);
			tile.tabIndex = index === Math.max(here, 0) ? 0 : -1;
			if (index === here) {
				tile.dataset.this = "";
				tile.setAttribute("aria-current", "page");
			}
			return tile;
		}),
	);
	const rest = () => {
		line.removeAttribute("data-reading");
		if (here < 0) {
			line.replaceChildren(element("span", { textContent: `${rules.length} rules, a tile for each` }));
			return;
		}
		const [before, after] = [rules[here - 1], rules[here + 1]];
		line.replaceChildren(before ? element("span", {}, "Before: ", link(before)) : element("span", { textContent: `First of ${rules.length} in ${pluginName}` }), after ? element("span", {}, "After: ", link(after)) : element("span", { textContent: `Last of ${rules.length} in ${pluginName}` }));
	};
	const { choose } = explore(strip, (tile) => {
		if (!tile) {
			rest();
			return;
		}
		const [name, about] = rules[[...tiles.children].indexOf(tile)];
		line.dataset.reading = "";
		line.replaceChildren(element("span", {}, element("b", { textContent: name }), " ", ...inline(about)));
	});
	tiles.addEventListener("pointerleave", () => choose());
	tiles.addEventListener("focusout", (event) => {
		if (!tiles.contains(event.relatedTarget)) {
			choose();
		}
	});
	rest();
}

if (isHome) {
	everyRule();
} else {
	void pluginTiles();
}
await markReports();

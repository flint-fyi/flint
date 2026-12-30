// Puts the lens over the homepage's wall, and a strip of the wall at the top of the rules' pages.
import { lens } from "./lens.js";

let texts;
const about = () => (texts ??= fetch(new URL("about.json", import.meta.url)).then((response) => response.json()).catch(() => ({})));

const item = ({ id, name: plugin }, name, done) => ({ done, href: done ? `/rules/${id}/${name.toLowerCase()}/` : undefined, id: `${id}/${name}`, name, plugin });

const label = (id, name, counts) => ({ done: 1, href: `/rules/${id}/`, id, label: counts, name });

export function hero() {
	const wall = document.querySelector(".w-hero .w-wall");
	if (!wall) {
		return;
	}
	const names = wall.querySelector(".w-names");
	let plugin;
	const items = [...names.children].map((child) => {
		if (child.dataset.plugin) {
			plugin = { id: child.dataset.plugin, name: child.textContent };
			return label(plugin.id, plugin.name, child.dataset.rules);
		}
		return item(plugin, child.textContent, Number(child.localName === "i"));
	});
	const narrow = () => innerWidth < 800;
	const headline = wall.querySelector(".w-cut");
	const through = document.createElement("div");
	through.className = "w-cut w-through";
	through.setAttribute("aria-hidden", "true");
	through.append(...[...headline.childNodes].map((node) => node.cloneNode(true)));
	wall.append(through);
	lens(wall, names, {
		about,
		items,
		lower: () => (narrow() ? 0 : 0.22),
		radius: ({ width }) => (narrow() ? [170, 105] : [Math.max(200, width * 0.21), Math.max(80, width * 0.092)]),
		reading: narrow() ? 25 : 27,
		// The lens rests below the headline, clear of all its letters, on whichever rule is there.
		rest({ places, center, sizes }) {
			const x = sizes.width * (narrow() ? 0.5 : 0.7);
			const y = sizes.height * (narrow() ? 0.63 : 0.69);
			let best;
			let closest = Infinity;
			for (const { index } of places) {
				const middle = center(index);
				const distance = Math.hypot(middle.x - x, (middle.y - y) * 4);
				if (items[index].done && !items[index].label && distance < closest) {
					[best, closest] = [index, distance];
				}
			}
			return best;
		},
	});
}

// The part of the wall around the page's rule, with the lens resting on it. On a plugin's page it rests on the plugin's own name.
export async function strip() {
	const [, plugin, rule] = /^\/rules\/(?:([\w-]+)\/)?(?:([\w-]+)\/)?$/.exec(globalThis.gallery.pagePath) ?? [];
	const page = document.querySelector(".page");
	if (!page || !globalThis.gallery.pagePath.startsWith("/rules/")) {
		return;
	}
	const walls = await (await fetch(new URL("wall.json", import.meta.url))).json();
	const all = walls.flatMap((each) => [label(each.id, each.name, `${each.rules.filter(([, done]) => done).length} of ${each.rules.length} rules implemented`), ...each.rules.map(([name, done]) => item(each, name, done))]);
	const here = Math.max(0, all.findIndex((entry) => entry.id.toLowerCase() === [plugin, rule].filter(Boolean).join("/")));
	const some = Math.ceil(innerWidth / 44) * 10;
	const first = Math.max(0, here - some);
	const list = all.slice(first, here + some * 2);
	const names = document.createElement("p");
	names.className = "w-names";
	for (const entry of list) {
		const element = document.createElement(entry.label ? "b" : entry.done ? "i" : "u");
		element.textContent = entry.name;
		names.append(element, " ");
	}
	const wall = document.createElement("div");
	wall.className = "w-wall";
	wall.append(names);
	const box = document.createElement("div");
	box.className = "w-strip not-content";
	box.setAttribute("aria-hidden", "true");
	box.append(wall);
	page.querySelector("header.header").after(box);

	// Moves the wall up until this rule's line is in the middle, or as near to it as the wall's start allows.
	const target = names.children[here - first];
	await document.fonts.ready;
	const align = () => {
		names.style.translate = "0 0";
		const top = target.getBoundingClientRect().top - wall.getBoundingClientRect().top;
		names.style.translate = `0 ${-Math.max(0, Math.round(top - wall.clientHeight / 2 + target.offsetHeight / 2))}px`;
	};
	align();
	lens(wall, names, {
		about,
		align,
		captionIn: box,
		items: list,
		radius: ({ height, width }) => [Math.min(340, width * 0.45), height * 0.52],
		reading: 28,
		rest: list[here - first].id.toLowerCase().startsWith(plugin ?? " ") ? here - first : undefined,
	});
}

import { element, fixes, inline, isHome, loadRules, markReports, packageManagers, rule, search, tabList } from "../../kits/demo/kit.js";

const root = document.documentElement;

function workWall() {
	const wall = document.querySelector(".w-wall");
	packageManagers(wall.querySelector("[data-scope]"));
	for (const tabs of wall.querySelectorAll(".w-tabs")) {
		tabList(tabs);
	}
	fixes(wall.querySelector("[data-fixes]"));

	const presets = wall.querySelector("[data-presets]");
	const masks = Object.entries(JSON.parse(presets.dataset.presets));
	const switches = [...presets.querySelectorAll("[role=switch]")];
	const total = masks.reduce((sum, [, count]) => sum + count, 0);
	presets.addEventListener("click", (event) => {
		const pressed = event.target.closest("[role=switch]");
		if (!pressed) {
			return;
		}
		pressed.setAttribute("aria-checked", String(pressed.getAttribute("aria-checked") === "false"));
		const chosen = switches.reduce((bits, each, at) => bits | (each.getAttribute("aria-checked") === "true" ? 1 << at : 0), 0);
		const on = masks.reduce((sum, [mask, count]) => sum + (mask & chosen ? count : 0), 0);
		presets.querySelector("[data-on]").textContent = on;
		presets.querySelector(".w-meter i").style.setProperty("--part", on / total);
	});

	const input = wall.querySelector("#wall-search");
	const list = input.nextElementSibling;
	const first = [...list.children];
	let loading;
	input.addEventListener("focus", () => (loading ??= loadRules()), { once: true });
	input.addEventListener("input", async () => {
		const data = await (loading ??= loadRules());
		const text = input.value.trim();
		if (!text) {
			list.replaceChildren(...first);
			return;
		}
		const found = search(data, text, 5);
		list.replaceChildren(
			...found.map(({ about, href, id }) => element("li", {}, element("a", { href, textContent: id }), element("span", {}, ...inline(about)))),
			...(found.length ? [] : [element("li", { textContent: "No rule mentions that." })]),
		);
	});
}

// While there's room, a rule's facts, options and equivalents sit beside its text.
function pinParts() {
	const details = document.querySelector("dl.details");
	const sidebar = document.querySelector(".right-sidebar");
	if (!sidebar) {
		return;
	}
	const beside = element("div", { className: "w-beside" });
	const facts = element("section", { className: "w-part sl-markdown-content" });
	const equivalents = element("section", { className: "w-part" });
	const inside = equivalents.appendChild(element("div", { className: "sl-markdown-content" }));
	const heading = document.querySelector("#equivalents-in-other-linters")?.closest(".sl-heading-wrapper");
	const moved = [[details, facts], ...(heading ? [[heading, inside], [heading.nextElementSibling, inside]] : [])].map(([part, to]) => {
		const place = document.createComment("");
		part.before(place);
		return { part, place, to };
	});
	const options = document.querySelector("#options")?.closest(".sl-heading-wrapper");
	const names = [];
	for (let next = options?.nextElementSibling; next && !next.matches(".level-h2"); next = next.nextElementSibling) {
		const title = next.querySelector(":scope > h3:has(code)");
		if (title) {
			names.push(element("a", { href: `#${title.id}`, textContent: title.textContent }));
		}
	}
	const optionsPart = names.length ? element("section", { className: "w-part w-options not-content" }, element("header", {}, element("h2", { textContent: "Options" })), ...names) : undefined;
	beside.append(facts, ...(optionsPart ? [optionsPart] : []), ...(heading ? [equivalents] : []));
	const wide = matchMedia("(width >= 72rem)");
	const arrange = () => {
		root.toggleAttribute("data-parts", wide.matches);
		for (const { part, place, to } of moved) {
			if (wide.matches) {
				to.append(part);
			} else {
				place.after(part);
			}
		}
		if (wide.matches) {
			sidebar.prepend(beside);
		} else {
			beside.remove();
		}
	};
	wide.addEventListener("change", arrange);
	arrange();
}

if (isHome) {
	workWall();
}
if (rule) {
	pinParts();
}
await markReports();

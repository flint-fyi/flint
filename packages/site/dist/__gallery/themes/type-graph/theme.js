import { staying, strands } from "/__gallery/kits/syntax/strands.mjs";

const root = document.documentElement;
const { pagePath, reduced } = globalThis.gallery;
const presets = ["logical", "logicalStrict", "stylistic", "stylisticStrict", "javascript", "performanceStrict", "sorting", "security"];
const styles = getComputedStyle(root);
const color = (name) => styles.getPropertyValue(`--${name}`).trim();
const font = (size) => `700 ${size}px ${styles.getPropertyValue("--sl-font")}`;

// Rules on each plugin's page, for the size of its dot.
const sizes = { astro: 2, browser: 17, changesets: 3, css: 1, flint: 14, json: 3, jsx: 43, md: 16, node: 11, "package-json": 93, spelling: 1, svelte: 1, ts: 302, vitest: 14, vue: 1, yaml: 10 };
const dotSize = (count) => Math.round(6 + Math.sqrt(count) * 0.62);

function center(element, box) {
	const { bottom, left, right, top } = element.getBoundingClientRect();
	return [(left + right) / 2 - box.left, (top + bottom) / 2 - box.top];
}

function heroGraph(stage) {
	const canvas = stage.querySelector("canvas");
	const said = document.querySelector(".said");
	const usual = said.textContent;
	const shown = () => [...stage.querySelectorAll(".lines")].find((svg) => getComputedStyle(svg).display !== "none");
	const graph = strands({
		canvas,
		font: font(14),
		lean: 0.34,
		measure({ width }) {
			const svg = shown();
			const scale = width / svg.viewBox.baseVal.width;
			return [...svg.querySelectorAll("a")].map((link) => {
				const line = link.querySelector(".line");
				const [x1, y1, x, y, x2, y2] = line.getAttribute("d").match(/-?[\d.]+/g).map((value) => value * scale);
				return { bend: [x, y], color: color(line.classList[1]), from: [x1, y1], id: link.dataset.edge, label: link.dataset.count, labelAt: 0.55, to: [x2, y2], width: Math.max(1.1, line.getAttribute("stroke-width") * scale) };
			});
		},
		paper: color("paper"),
		reach: 190,
		reduced,
	});
	stage.setAttribute("data-live", "");

	const edgesOf = (target) => new Set(target.dataset.edge ? [target.dataset.edge] : [...shown().querySelectorAll("a")].map((link) => link.dataset.edge).filter((edge) => edge.split(" ").includes(target.dataset.node)));
	let pinned;
	const show = (target) => {
		stage.querySelector(".stayed")?.classList.remove("stayed");
		target?.classList.add("stayed");
		graph.focus(target && edgesOf(target));
		said.textContent = target?.dataset.said ?? usual;
	};
	const pin = (target) => {
		pinned?.setAttribute("aria-pressed", "false");
		pinned = target === pinned ? undefined : target;
		pinned?.setAttribute("aria-pressed", "true");
		show(pinned);
	};
	stage.addEventListener("click", ({ target }) => {
		const preset = target.closest("button");
		if (preset) {
			pin(preset);
		} else if (pinned && !target.closest("a")) {
			pin(undefined);
		}
	});
	stage.addEventListener("keydown", ({ key }) => key === "Escape" && pinned && pin(undefined));
	staying({ host: stage, off: () => show(pinned), on: show, selector: "[data-node], [data-edge]" });
}

function sidebar() {
	const groups = { "Core Plugins": "core", "Focused Plugins": "focused", "Incubator Plugins": "incubator" };
	for (const group of document.querySelectorAll("#starlight__sidebar .top-level details")) {
		const kind = groups[group.querySelector("summary").textContent.trim()];
		const links = [...group.querySelectorAll("ul a")];
		if (kind) {
			group.classList.add(kind);
			for (const link of links) {
				link.style.setProperty("--size", `${dotSize(sizes[link.pathname.split("/")[2]] ?? 0)}px`);
			}
		}
		const canvas = document.createElement("canvas");
		canvas.setAttribute("aria-hidden", "true");
		group.prepend(canvas);
		const summary = group.querySelector("summary");
		strands({
			canvas,
			host: group,
			lean: 0.42,
			measure(box) {
				if (!group.open) {
					return [];
				}
				const from = [15, summary.getBoundingClientRect().bottom - box.top - 2];
				return links.map((link) => {
					const { left, top } = link.getBoundingClientRect();
					const rem = 16;
					const to = [left - box.left - 0.95 * rem, top - box.top + 0.98 * rem];
					const current = link.getAttribute("aria-current") === "page";
					return { alpha: current ? 1 : 0.5, bend: [from[0] - 1, to[1] - 2], color: color(kind ?? "idle"), from, to, width: current ? 2.5 : 1.4 };
				});
			},
			reach: 90,
			reduced,
		});
	}
}

async function around(lede) {
	const [, , plugin, slug] = pagePath.split("/");
	const response = await fetch(new URL(`./maps/${plugin}.json`, import.meta.url));
	if (!response.ok) {
		return;
	}
	const { group, rules } = await response.json();
	const at = rules.findIndex(([each]) => each === slug);
	if (at < 0) {
		return;
	}
	const [, name, own, linked = []] = rules[at];
	const known = new Set([slug, ...linked.map(([path]) => path.split("/")[3])]);
	const nearby = [at - 1, at + 1, at - 2, at + 2].filter((index) => rules[index] && !known.has(rules[index][0])).slice(0, Math.max(2, 4 - linked.length)).sort((a, b) => a - b);
	const split = (text) => text.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	const near = nearby.map((index) => ({ href: `/rules/${plugin}/${rules[index][0]}/`, index, kind: group, name: split(rules[index][1]), presets: rules[index][2], size: 8 }));
	const pluginLink = document.querySelector(".details dd a");
	const rows = [
		{ href: `/rules/${plugin}/`, id: "plugin", kind: group, name: pluginLink.textContent, place: "plugin", size: Math.max(17, dotSize(rules.length) * 1.2) },
		...near.filter(({ index }) => index < at),
		{ id: "own", kind: group, name: split(name), size: 15 },
		...near.filter(({ index }) => index > at),
		...linked.map(([href, title, kind]) => ({ href, kind, linked: true, name: split(title), place: "linked", presets: rules.find(([each]) => href === `/rules/${plugin}/${each}/`)?.[2], size: 8 })),
		...own.map((preset) => ({ href: [...document.querySelectorAll(".details .flint-preset")].find(({ textContent }) => textContent.trim() === presets[preset])?.getAttribute("href") ?? `/rules/${plugin}/`, kind: "preset", name: presets[preset], place: "preset", preset, size: 13 })),
	];
	const section = document.createElement("nav");
	section.className = "around";
	section.setAttribute("aria-labelledby", "around-title");
	section.innerHTML = `<h2 id="around-title">Around this rule</h2><canvas aria-hidden="true"></canvas><ul>${rows.map((row) => `<li class="${row.kind}${row.place ? ` place-${row.place}` : ""}" style="--size:${row.size}px">${row.href ? `<a href="${row.href}">${row.name}</a>` : `<b aria-current="page">${row.name}</b>`}</li>`).join("")}</ul>${linked.length ? "<p>Rules joined to this one are linked from its page, or link to it.</p>" : ""}`;
	const items = [...section.querySelectorAll("li")];
	const panel = document.querySelector(".right-sidebar-panel");
	const wide = matchMedia("(width >= 72rem)");
	const place = () => (wide.matches && panel ? panel.prepend(section) : lede.parentElement.append(section));
	place();
	wide.addEventListener("change", place);

	const map = strands({
		canvas: section.querySelector("canvas"),
		host: section,
		lean: 0.3,
		measure(box) {
			const points = items.map((item) => {
				const { left, top } = item.getBoundingClientRect();
				const size = Number.parseFloat(getComputedStyle(item.firstElementChild).fontSize);
				return [left - box.left - 20, top - box.top + 3.2 + size * 0.66];
			});
			const ownIndex = rows.findIndex(({ id }) => id === "own");
			const join = (a, b, strong, tint) => {
				const [[x, y1], [, y2]] = [points[a], points[b]];
				const depth = Math.min(118, 26 + Math.abs(y2 - y1) * 0.62);
				return { alpha: strong ? 0.95 : 0.3, bend: [x - depth, (y1 + y2) / 2], color: tint, from: [x, y1], id: `${a}-${b}`, to: [x, y2], width: strong ? 2.4 : 1.4 };
			};
			const tint = color(group);
			const edges = [];
			for (const [index, row] of rows.entries()) {
				const isRule = !row.place || row.linked;
				if (isRule && (!row.linked || row.href.startsWith(`/rules/${plugin}/`))) {
					edges.push(join(0, index, index === ownIndex, tint));
				}
				if (row.linked) {
					edges.push(join(ownIndex, index, true, color("sl-color-white")));
				}
				if (row.place === "preset") {
					for (const [other, { id, presets: theirs }] of rows.entries()) {
						if (id === "own" || theirs?.includes(row.preset)) {
							edges.push(join(other, index, id === "own", tint));
						}
					}
				}
			}
			return edges.sort((a, b) => a.width - b.width);
		},
		reach: 90,
		reduced,
	});
	document.fonts.ready.then(map.refresh);
	staying({
		host: section,
		off: () => map.focus(),
		on: (item) => {
			const index = String(items.indexOf(item));
			const ids = new Set();
			for (let other = 0; other < items.length; other++) {
				ids.add(`${index}-${other}`).add(`${other}-${index}`);
			}
			map.focus(ids);
		},
		selector: "li",
	});
}

function joints() {
	for (const tab of document.querySelectorAll('starlight-tabs [role="tab"]')) {
		const [, sign] = /^\s*([❌✅])/u.exec(tab.textContent) ?? [];
		if (!sign) {
			continue;
		}
		tab.innerHTML = tab.innerHTML.replace(/[❌✅]\s*/u, "");
		const joined = sign === "✅";
		tab.insertAdjacentHTML("afterbegin", `<svg aria-hidden="true" class="joint ${joined ? "incubator" : "focused"}" viewBox="0 0 42 16"><path d="${joined ? "M6 8H36" : "M6 8H14M28 8H36"}" stroke-width="3"/><circle cx="6" cy="8" r="5.500" stroke="none"/><circle cx="36" cy="8" r="5.500" stroke="none"/></svg>`);
	}
}

function homeRules(list) {
	const canvas = list.querySelector(".joined canvas");
	const rules = [...list.querySelectorAll(".rule")];
	const wide = matchMedia("(width >= 72rem)");
	const graph = strands({
		canvas,
		host: list,
		lean: 0.4,
		measure(box) {
			if (!wide.matches) {
				return [];
			}
			return rules.map((rule, index) => {
				const preset = rule.querySelector(".flint-preset").dataset.preset;
				const target = list.querySelector(`[data-joins="${preset}"]`);
				const { bottom, right, top } = rule.getBoundingClientRect();
				const from = [right - box.left, (top + bottom) / 2 - box.top];
				const to = [target.getBoundingClientRect().left - box.left - 21.6, center(target, box)[1]];
				return { alpha: 0.6, bend: [from[0] + (to[0] - from[0]) * 0.55, from[1]], color: color("core"), from, id: String(index), preset, to, width: 2.4 };
			});
		},
		reach: 170,
		reduced,
	});
	staying({
		host: list,
		off: () => graph.focus(),
		on: (target) => graph.focus(new Set(rules.flatMap((rule, index) => (rule === target || rule.querySelector(".flint-preset").dataset.preset === target.dataset.joins ? [String(index)] : [])))),
		selector: ".rule, [data-joins]",
	});
}

try {
	for (const title of document.querySelectorAll(":root[data-has-sidebar] main h1")) {
		title.innerHTML = title.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	joints();
	sidebar();
	const lede = document.querySelector(".sl-markdown-content > .lede");
	if (lede) {
		await around(lede);
	}
} finally {
	root.setAttribute("data-ready-type-graph", "");
}

const stage = document.querySelector(".stage");
if (stage) {
	heroGraph(stage);
	homeRules(document.querySelector(".trail-map .rules"));
}

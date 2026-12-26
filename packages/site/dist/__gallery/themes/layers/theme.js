import { rule } from "../../kits/grid/kit.js";

// A rule page's small copy of the drawing: the rules sheet, split into one strip for each plugin, with this one's filled in.
const root = document.documentElement;
try {
	const panel = rule && document.querySelector(".right-sidebar-panel > .sl-container");
	const plugins = [...document.querySelectorAll('#starlight__sidebar a[href^="/rules/"]')]
		.map((link) => /^\/rules\/([^/]+)\/$/.exec(link.getAttribute("href"))?.[1])
		.filter((plugin) => plugin && !plugin.endsWith("implementing"));
	const place = rule ? plugins.indexOf(rule.plugin) : -1;
	const home = document.querySelector(".details a[href^='/rules/']");
	if (panel && home && place >= 0) {
		const [width, depth, gap] = [100, 60, 27];
		const [cos, sin] = [0.9397, 0.342];
		const at = (x, y) => `${((x - y + depth) * cos).toFixed(1)} ${((x + y) * sin).toFixed(1)}`;
		const sheet = (from, to) => `M${at(from, 0)}L${at(to, 0)}L${at(to, depth)}L${at(from, depth)}Z`;
		const names = ["Presets", "Rules", "Language plugins", "Core"];
		const strip = width / plugins.length;
		const drawing = names
			.map((name, level) => {
				const mark = name === "Rules" ? `<path class="here" d="${sheet(place * strip, (place + 1) * strip)}"/>` : "";
				return `<g transform="translate(0 ${level * gap})"><path class="${name === "Presets" ? "open" : ""}" d="${sheet(0, width)}"/>${mark}</g>`;
			})
			.reverse()
			.join("");
		const figure = document.createElement("div");
		figure.className = "where";
		figure.innerHTML = `<svg viewBox="-1 -1 153 139" aria-hidden="true">${drawing}</svg><p>A rule in <a></a></p>`;
		const link = figure.querySelector("a");
		link.href = home.getAttribute("href");
		link.textContent = `the ${home.textContent} plugin`;
		panel.prepend(figure);
	}
} finally {
	root.dataset.readyLayers = "";
}

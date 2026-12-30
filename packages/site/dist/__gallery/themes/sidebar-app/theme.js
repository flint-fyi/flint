import { breakable, element, filterRules, start } from "../../kits/docs/kit.js";
import names from "./names.js";

/** Puts the rest of the plugin's rules in the sidebar, and the other plugins in a menu above them. */
function listPluginRules() {
	const plugin = document.querySelector("main dl.details dd a");
	const menu = document.querySelector("#starlight__sidebar .top-level");
	const pane = document.getElementById("starlight__sidebar");
	if (!plugin || !menu) {
		return;
	}
	const { pagePath } = globalThis.gallery;
	const base = new URL(plugin.href).pathname;
	const id = base.split("/")[2];
	let current;
	const list = element("ul");
	for (const name of names[id]) {
		const path = `${base}${name.toLowerCase()}/`;
		const link = element("a", { href: path }, name);
		if (path === pagePath) {
			link.setAttribute("aria-current", "page");
			link.replaceChildren(...breakable(name));
			current = link;
		}
		list.append(element("li", {}, link));
	}
	const others = element("details", { className: "other-plugins" }, element("summary", {}, "All plugins"));
	menu.before(others);
	others.append(menu);
	others.after(
		element(
			"section",
			{ className: "plugin-rules" },
			element("h2", {}, element("a", { href: base }, plugin.textContent), element("span", {}, `${names[id].length} rules`)),
			list,
		),
	);

	// Stay where the sidebar was, if the rule is in view there. Otherwise bring the rule to a third of the way down.
	const key = `flint-sidebar-${id}`;
	pane.scrollTop = Number(sessionStorage.getItem(key) ?? 0);
	if (current) {
		const top = current.getBoundingClientRect().top - pane.getBoundingClientRect().top;
		if (top < 0 || top > pane.clientHeight - 40) {
			pane.scrollTop += top - pane.clientHeight / 3;
		}
	}
	addEventListener("pagehide", () => sessionStorage.setItem(key, pane.scrollTop));
}

start(() => {
	listPluginRules();
	filterRules();
});

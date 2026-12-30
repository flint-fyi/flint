import { element, filterRules, start } from "../../kits/docs/kit.js";

/** "None" or a link, or nothing on the pages that don't say. */
function options() {
	const heading = document.querySelector("main #options");
	if (!heading) {
		return undefined;
	}
	const next = heading.parentElement.nextElementSibling;
	return next.textContent.trim() === "This rule is not configurable." ? "None" : element("a", { href: "#options" }, "Configurable");
}

function showFacts() {
	const details = document.querySelector("main dl.details");
	const panel = document.querySelector(".right-sidebar-panel .sl-container");
	if (!details || !panel) {
		return;
	}
	const copy = (links) => [...links].map((link) => element("a", { href: link.getAttribute("href") }, link.textContent));
	const facts = element("dl", { className: "facts" });
	const add = (label, ...values) => facts.append(element("div", {}, element("dt", {}, label), element("dd", {}, ...values)));
	const [plugin, presets] = details.querySelectorAll("dd");
	add("Plugin", ...copy(plugin.querySelectorAll("a")));
	if (presets) {
		add("Presets", ...copy(presets.querySelectorAll("a")));
	}
	const configurable = options();
	if (configurable) {
		add("Options", configurable);
	}

	const heading = document.querySelector("main #equivalents-in-other-linters")?.parentElement;
	const list = heading?.nextElementSibling;
	if (list?.matches("ul")) {
		for (const item of list.children) {
			add(item.firstChild.textContent.replace(/:.*/s, "").trim(), ...copy(item.querySelectorAll("a")));
		}
		for (const node of [heading, list, document.querySelector('starlight-toc a[href="#equivalents-in-other-linters"]')?.parentElement]) {
			node?.classList.add("in-facts");
		}
	}
	panel.prepend(facts);
}

start(() => {
	showFacts();
	filterRules();
});

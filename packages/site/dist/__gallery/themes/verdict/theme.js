import { element, filterRules, isRulePage, start } from "../../kits/docs/kit.js";

/** "Part of the TypeScript plugin, in its logical and logicalStrict presets." */
function writeStanding() {
	const details = document.querySelector("main dl.details");
	const [plugin, presets] = details.querySelectorAll("dd");
	const links = presets ? [...presets.children] : [];
	const line = element("p", { className: "standing" }, "Part of the ", plugin.firstElementChild.cloneNode(true), " plugin");
	links.forEach((link, index) => {
		line.append(index === 0 ? ", in its " : index === links.length - 1 ? " and " : ", ", link.cloneNode(true));
	});
	line.append(links.length === 0 ? "." : links.length === 1 ? " preset." : " presets.");
	details.before(line);
}

/** The tabs' names become headings, and their panels plain sections. */
function untab() {
	for (const tabs of document.querySelectorAll("main starlight-tabs")) {
		for (const tab of tabs.querySelectorAll("[role=tab]")) {
			const panel = document.getElementById(tab.hash.slice(1));
			const heading = element("h3", {}, ...[...tab.childNodes].map((node) => node.cloneNode(true)));
			heading.normalize();
			if (tab.dataset.verdict === "correct" && heading.textContent.startsWith("With")) {
				heading.prepend("Correct, ");
				heading.childNodes[1].data = heading.childNodes[1].data.replace("With", "with");
			}
			const band = element("section", { className: "band" }, heading, ...panel.childNodes);
			band.dataset.verdict = tab.dataset.verdict;
			panel.replaceWith(band);
		}
	}
}

start(() => {
	if (isRulePage()) {
		writeStanding();
		untab();
	}
	filterRules();
});

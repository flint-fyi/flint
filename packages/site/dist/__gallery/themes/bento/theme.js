import { rule } from "../../kits/grid/kit.js";

// A rule's facts as a row of small cells. Everything in them is already on the page.
const root = document.documentElement;
try {
	const details = rule && document.querySelector(".sl-markdown-content > .details");
	if (details) {
		const cell = (name, ...content) => {
			const term = document.createElement("dt");
			term.textContent = name;
			const description = document.createElement("dd");
			description.append(...content);
			const wrapper = document.createElement("div");
			wrapper.append(term, description);
			return wrapper;
		};
		const link = (href, text) => {
			const element = document.createElement("a");
			element.href = href;
			element.textContent = text;
			return element;
		};
		// Each fact is a <dt> with its <dd>, so they can be grouped as they are.
		const facts = [...details.querySelectorAll("dt")].map((term) => cell(term.textContent, ...term.nextElementSibling.childNodes));

		const options = document.querySelector("#options")?.closest(".sl-heading-wrapper");
		if (options) {
			const none = options.nextElementSibling?.textContent.trim() === "This rule is not configurable.";
			facts.push(cell("Options", none ? "None" : link("#options", "Configurable")));
		}
		const equivalents = document.querySelector("#equivalents-in-other-linters")?.closest(".sl-heading-wrapper")?.nextElementSibling;
		const linters = equivalents?.matches("ul") ? [...equivalents.children].map((item) => item.textContent.split(":")[0].trim()) : [];
		if (linters.length) {
			facts.push(cell("Also in", link("#equivalents-in-other-linters", linters.join(", "))));
		}
		details.replaceChildren(...facts);
	}
} finally {
	root.dataset.readyBento = "";
}

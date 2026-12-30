const root = document.documentElement;
const content = document.querySelector(".sl-markdown-content");
const title = root.hasAttribute("data-has-sidebar") ? document.querySelector("main h1") : undefined;
const facts = content?.querySelector(":scope > .details");

const make = (tag, className, ...children) => {
	const element = document.createElement(tag);
	element.className = className;
	element.append(...children);
	return element;
};

/** Opens a rule with its plate: the first Incorrect example, captioned with what the rule says about it. */
function plate() {
	const caption = content.querySelector(":scope > .lede");
	const example = [...document.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent.includes("Incorrect"));
	const code = example && document.getElementById(example.getAttribute("aria-controls") ?? example.getAttribute("href")?.slice(1))?.querySelector(".expressive-code pre");
	const panel = title.closest(".sl-container");
	const figure = make("figure", "specimen-figure");

	if (code) {
		const lines = [...code.querySelectorAll(".ec-line")].map((line) => line.textContent.replace(/\n$/, ""));
		const copy = code.cloneNode(true);
		copy.removeAttribute("tabindex");
		const specimen = make("div", "specimen expressive-code", copy);
		specimen.style.setProperty("--longest", Math.max(8, ...lines.map((line) => line.length)));
		specimen.style.setProperty("--lines", lines.length);
		figure.append(make("p", "verdict", "Incorrect"), specimen);
	}
	if (caption) {
		figure.append(make("figcaption", "", caption));
	}

	const side = make("div", "facts", facts);
	const heading = document.getElementById("equivalents-in-other-linters");
	const wrapper = heading?.closest(".sl-heading-wrapper");
	const list = wrapper?.nextElementSibling;
	if (list?.matches("ul")) {
		// The equivalents move up here, so the bar of sections doesn't need to lead to them.
		document.querySelector('starlight-toc a[href="#equivalents-in-other-linters"]')?.closest("li")?.remove();
		heading.textContent = "Similar species";
		wrapper.remove();
		for (const link of list.querySelectorAll("code")) {
			link.innerHTML = link.textContent.replaceAll("/", "/<wbr>");
		}
		side.append(make("section", "species", heading, list));
	}
	panel.classList.add("plate");
	panel.append(figure, side);
}

/** Wide enough windows show Incorrect and Correct as facing pages. */
function facing() {
	if (!matchMedia("(width >= 72rem)").matches) {
		return;
	}
	for (const tabs of document.querySelectorAll("starlight-tabs")) {
		const labels = [...tabs.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent.replace(/^[❌✅]\s*/u, "").trim());
		if (labels.join() !== "Incorrect,Correct") {
			continue;
		}
		tabs.querySelector(".tablist-wrapper").remove();
		const panels = [...tabs.querySelectorAll('[role="tabpanel"]')];
		const spread = make("div", "facing");
		panels.forEach((panel, i) => {
			spread.append(make("div", `side ${labels[i].toLowerCase()}`, make("p", "verdict", labels[i]), ...panel.childNodes));
		});
		tabs.replaceWith(spread);
	}
}

/** A bar with more sections than fit slides along to the one being read. */
function follow() {
	const bar = document.querySelector(".right-sidebar");
	const sections = bar?.querySelector("starlight-toc");
	if (!sections) {
		return;
	}
	new MutationObserver(() => {
		const link = [...sections.querySelectorAll("nav > ul > li")].find((item) => item.querySelector('[aria-current="true"]'));
		if (link && bar.scrollWidth > bar.clientWidth) {
			bar.scrollTo({ behavior: root.dataset.motion === "reduced" ? "auto" : "smooth", left: link.offsetLeft - bar.clientWidth / 2 });
		}
	}).observe(sections, { attributeFilter: ["aria-current"], subtree: true });
}

try {
	follow();
	if (title) {
		// A long name breaks between its words, not inside one.
		title.innerHTML = title.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	for (const name of document.querySelectorAll('[class*="_rulesTable_"] td:first-child > code')) {
		(name.querySelector("a") ?? name).innerHTML = name.textContent.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	for (const cell of document.querySelectorAll(".sl-markdown-content td")) {
		if (/^[✅☑]/u.test(cell.textContent)) {
			cell.textContent = cell.textContent.replace(/^[✅☑]\uFE0F?\s*/u, "");
		}
	}
	if (facts && title) {
		const plugin = facts.querySelector('a[href^="/rules/"]')?.getAttribute("href");
		document.querySelector(`#starlight__sidebar .top-level a[href="${plugin}"]`)?.setAttribute("aria-current", "true");
		plate();
		facing();
	}
	for (const tab of document.querySelectorAll('[role="tab"]')) {
		for (const node of tab.childNodes) {
			if (node instanceof Text) {
				node.data = node.data.replace(/^[❌✅]\s*/u, "");
			}
		}
	}
} finally {
	root.setAttribute("data-ready-field-guide", "");
}

// Shared by the stone themes. Changes the page once, however many themes ask for it.

const icons = {
	correct: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.600 6.200 13 14 3.400"/></svg>',
	incorrect: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13"/></svg>',
};

// Swaps the emoji for drawn marks, and says on each panel which kind of examples it holds.
export function markExamples() {
	for (const tabs of document.querySelectorAll("starlight-tabs:not([data-examples])")) {
		const labels = [...tabs.querySelectorAll('[role="tab"]')];
		const kinds = labels.map((tab) => ({ "❌": "incorrect", "✅": "correct" })[tab.textContent.trim()[0]]);
		if (kinds.length === 0 || kinds.includes(undefined)) {
			continue;
		}
		tabs.dataset.examples = kinds.join(" ");
		for (const [index, tab] of labels.entries()) {
			// Some labels name an option, like "✅ With `prefer`".
			const name = tab.textContent.trim().slice(1).trim().replaceAll(/`([^`<]+)`/g, "<code>$1</code>");
			tab.innerHTML = `<span class="mark">${icons[kinds[index]]}</span><span>${name}</span>`;
			tab.dataset.kind = kinds[index];
			const panel = document.getElementById(tab.hash.slice(1));
			if (panel) {
				panel.dataset.kind = kinds[index];
				if (!panel.querySelector(":scope > .kind")) {
					const heading = document.createElement("p");
					heading.className = "kind not-content";
					heading.setAttribute("aria-hidden", "true");
					heading.innerHTML = `<span class="mark">${icons[kinds[index]]}</span><span>${name}</span>`;
					panel.prepend(heading);
				}
			}
		}
	}
}

// Shows every kind of example at once, without tabs.
export function showAllExamples() {
	for (const tabs of document.querySelectorAll("starlight-tabs[data-examples]")) {
		// The site's own script still looks for the tabs, so hide them instead of removing them.
		tabs.querySelector(".tablist-wrapper")?.style.setProperty("display", "none", "important");
		tabs.dataset.open = "";
		for (const panel of tabs.querySelectorAll('[role="tabpanel"]')) {
			const heading = panel.querySelector(":scope > .kind");
			panel.hidden = false;
			panel.setAttribute("role", "group");
			panel.removeAttribute("aria-labelledby");
			panel.setAttribute("aria-label", heading.textContent);
			heading.removeAttribute("aria-hidden");
		}
	}
}

// Rule names are one long word, so say where they may break.
export function breakNames() {
	for (const heading of document.querySelectorAll("h1#_top")) {
		if (heading.childElementCount === 0 && !heading.textContent.includes(" ")) {
			heading.innerHTML = heading.textContent.replaceAll(/([a-z\d])([A-Z])/g, "$1<wbr>$2");
		}
	}
}

// 361 of the 532 rules have no options. That deserves a phrase, not a section.
export function quietOptions() {
	for (const heading of document.querySelectorAll('.sl-heading-wrapper:has(> h2[id^="options"])')) {
		const next = heading.nextElementSibling;
		const after = next?.nextElementSibling;
		if (next?.textContent.trim() === "This rule is not configurable." && (!after || after.matches(".sl-heading-wrapper"))) {
			heading.classList.add("no-options");
			next.classList.add("no-options-note");
		}
	}
}

export const facts = document.querySelector(".sl-markdown-content > dl.details");

export function rulePage() {
	markExamples();
	breakNames();
	quietOptions();
}

// Each plugin has the site's logo in its own color. Redraws it in the theme's shapes, given as SVG that uses --plugin.
export function redrawPluginLogos(viewBox, shapes) {
	for (const logo of document.querySelectorAll('svg[class*="_coloredLogo_"]')) {
		const color = [...logo.querySelectorAll("path")].map((path) => path.getAttribute("fill")).find((fill) => fill && !["black", "none", "white"].includes(fill));
		logo.style.setProperty("--plugin", color ?? "currentcolor");
		logo.setAttribute("viewBox", viewBox);
		logo.innerHTML = shapes;
	}
}

export const flame = "M50 3C57 24 84 38 84 66c0 20-15 33-34 33S16 86 16 66c0-17 13-24 17-39 6 5 10 9 12 15C52 31 53 17 50 3Z";
export const love = "M50 88C27 73 31 52 42 52c5 0 8 4 8 8 0-4 3-8 8-8 11 0 15 21-8 36Z";
export const squiggle = "M8 114q10.500-13 21 0t21 0 21 0 21 0";

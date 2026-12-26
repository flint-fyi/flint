const root = document.documentElement;
const narrowest = 62;
const widest = 125;

// A long name breaks between its words, not inside one.
const breakable = (element) => {
	element.innerHTML = element.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
};

const names = [];
const title = root.hasAttribute("data-has-sidebar") ? document.querySelector("main h1") : undefined;
if (title) {
	breakable(title);
	names.push({ element: title, group: [title], tall: () => (innerWidth < 800 ? 96 : innerWidth * 0.155), smallest: () => (innerWidth < 800 ? 40 : 60) });
}
if (innerWidth < 800) {
	// Long lines break in two on a phone, near their middle.
	for (const line of document.querySelectorAll("[data-fit]")) {
		const text = line.textContent;
		if (text.length > 16) {
			const spaces = [...text.matchAll(/ /g)].map(({ index }) => index);
			const middle = spaces.reduce((best, at) => (Math.abs(at - text.length / 2) < Math.abs(best - text.length / 2) ? at : best));
			const rest = line.cloneNode();
			line.textContent = text.slice(0, middle);
			rest.textContent = text.slice(middle + 1);
			line.after(" ", rest);
		}
	}
}
for (const heading of document.querySelectorAll(".home-content h1, .home-content h2")) {
	names.push({ element: heading, group: [...heading.querySelectorAll("[data-fit]")], tall: () => innerWidth * (heading.matches("h1") ? (innerWidth < 800 ? 0.21 : 0.118) : innerWidth < 800 ? 0.15 : 0.082), smallest: () => 24 });
}

/*
Every name is as tall as the others of its kind, and as wide as the page.
Letters widen or narrow to fill the line, and only shrink once they're at their narrowest.
*/
const ruler = document.createElement("span");
ruler.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:900 100px Archivo;letter-spacing:-0.017em";

function widthOf(text, stretch) {
	ruler.textContent = text;
	ruler.style.fontStretch = `${stretch}%`;
	return ruler.getBoundingClientRect().width / 100;
}

function fit() {
	const rooms = names.map(({ element }) => element.clientWidth * 0.995);
	document.body.append(ruler);
	const plans = names.map(({ group, smallest, tall }, i) => {
		const texts = group.map((line) => line.textContent.trim());
		const longest = Math.max(...texts.map((text) => widthOf(text, narrowest)));
		const size = Math.max(smallest(), Math.min(tall(), rooms[i] / longest));
		return {
			size,
			widths: texts.map((text) => {
				let low = narrowest;
				let high = widest;
				for (let step = 0; step < 7; step += 1) {
					const middle = (low + high) / 2;
					if (widthOf(text, middle) * size > rooms[i]) {
						high = middle;
					} else {
						low = middle;
					}
				}
				return low;
			}),
		};
	});
	ruler.remove();
	names.forEach(({ element, group }, i) => {
		element.style.setProperty("--name-size", `${Math.floor(plans[i].size)}px`);
		group.forEach((line, j) => {
			line.style.setProperty("--name-width", `${plans[i].widths[j].toFixed(1)}%`);
		});
	});
}

/** The rules table becomes an index: in order of the alphabet, with a letter wherever it changes. */
function index() {
	const body = document.querySelector('table[class*="_rulesTable_"] tbody');
	if (!body) {
		return;
	}
	for (const name of body.querySelectorAll("td:first-child > code > a, td:first-child > code:not(:has(a))")) {
		breakable(name);
	}
	const rows = [...body.rows].map((row) => ({ name: row.querySelector("code")?.textContent ?? "", row }));
	if (rows.length < 40 || rows.some(({ name }) => name.includes("/"))) {
		return;
	}
	rows.sort((a, b) => a.name.localeCompare(b.name, "en"));
	let letter;
	for (const { name, row } of rows) {
		const initial = name[0]?.toUpperCase();
		if (initial !== letter) {
			letter = initial;
			row.dataset.letter = letter;
		}
	}
	body.append(...rows.map(({ row }) => row));
}

try {
	for (const tab of document.querySelectorAll('[role="tab"]')) {
		for (const node of tab.childNodes) {
			if (node instanceof Text) {
				node.data = node.data.replace("❌", "✕").replace("✅", "✓");
			}
		}
	}
	for (const cell of document.querySelectorAll(".sl-markdown-content td")) {
		if (/^[✅☑]/u.test(cell.textContent)) {
			cell.textContent = cell.textContent.replace(/^[✅☑]\uFE0F?\s*/u, "");
		}
	}
	index();
	if (names.length) {
		await document.fonts.load("900 100px Archivo");
		fit();
		let width = innerWidth;
		addEventListener("resize", () => {
			if (innerWidth !== width) {
				width = innerWidth;
				fit();
			}
		});
	}
} finally {
	root.setAttribute("data-ready-big-index", "");
}

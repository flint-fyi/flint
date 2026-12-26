import { rule, underlineReports } from "../../kits/optics/kit.mjs";

const { pagePath, reduced } = globalThis.gallery;
const root = document.documentElement;

// What's been straightened lasts for the visit: "all", or the names of the things on each page.
const key = "tidy-up";
const read = () => {
	try {
		return JSON.parse(sessionStorage.getItem(key)) ?? {};
	} catch {
		return {};
	}
};
const write = (value) => {
	try {
		sessionStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Without storage, the next page arrives crooked again.
	}
};

// Docs pages get only a few: the title, the Incorrect examples, and one more thing further down.
function wrap(element, label, { origin = "0 100%", turn = 0, x = 0, y = 0 }) {
	const box = document.createElement("span");
	box.className = "t-askew";
	box.dataset.askew = label;
	box.style.cssText = `--turn:${turn}deg;--x:${x}px;--y:${y}px;transform-origin:${origin}`;
	box.append(...element.childNodes);
	element.append(box);
}
function knock(element, label, { origin = "50% 50%", turn = 0, x = 0, y = 0 }) {
	element.classList.add("t-askew");
	element.dataset.askew = label;
	element.style.cssText += `;--turn:${turn}deg;--x:${x}px;--y:${y}px;transform-origin:${origin}`;
}
const playground = document.querySelector('[class*="_playground_"]');
if (!root.hasAttribute("data-has-hero") && !playground) {
	const field = pagePath.startsWith("/rules/") ? "yellow" : pagePath.startsWith("/blog/") ? "red" : "blue";
	root.style.setProperty("--field", `var(--${field})`);
	root.classList.toggle("t-barred", field === "yellow");
	const title = document.querySelector("main .content-panel h1");
	if (title) {
		title.setAttribute("aria-label", title.textContent.trim());
		wrap(title, `the title “${title.textContent.trim()}”`, { turn: title.textContent.length > 26 ? -0.8 : -1.8 });
	}
	if (rule) {
		for (const [index, panel] of [...document.querySelectorAll('.k-bad[role="tabpanel"]')].entries()) {
			const tab = document.getElementById(panel.getAttribute("aria-labelledby"));
			panel.classList.add("t-pile");
			panel.dataset.askew = index ? `the Incorrect examples, group ${index + 1}` : "the Incorrect examples";
			tab.parentElement.classList.add("t-askew", "t-tab");
			panel.tab = tab.parentElement;
		}
	} else {
		const row = document.querySelectorAll('[class*="_rulesTable_"] tbody tr')[4];
		const aside = document.querySelector(".sl-markdown-content > .starlight-aside");
		if (row) {
			// Only what's in the cell moves: a whole row would make the table scroll sideways.
			wrap(row.cells[0], `the row for ${row.cells[0].querySelector("code")?.textContent.trim()}`, { x: 14 });
		}
		if (aside) {
			knock(aside, `the note “${aside.getAttribute("aria-label") ?? "Note"}”`, { origin: "0 0", turn: 0.9 });
		}
	}
	const next = document.querySelector('.pagination-links a[rel="next"], .pagination-links a');
	if (next) {
		// The squiggle is a button, and a button can't be inside a link, so both go in a box.
		const box = document.createElement("div");
		box.className = "t-next";
		next.replaceWith(box);
		box.append(next);
		knock(box, `the link to “${next.querySelector(".link-title")?.textContent.trim()}”`, { origin: "100% 0", turn: 1.8, y: 4 });
	}
}
underlineReports();

const things = [...document.querySelectorAll("[data-askew]")];
const names = things.map((thing, index) => `${index} ${thing.dataset.askew}`);
const straight = (thing) => thing.classList.contains("t-straight");
const left = () => things.filter((thing) => !straight(thing));

const says = document.createElement("div");
says.className = "sr-only";
says.setAttribute("role", "status");
document.body.append(says);

const status = document.createElement("div");
status.className = "t-status";
status.innerHTML = '<button type="button" class="t-all">Fix all</button><span></span>';
const buttons = [];

function show() {
	const count = left().length;
	for (const button of buttons) {
		button.textContent = count ? "Fix all" : "Untidy it";
	}
	status.querySelector("span").textContent = count ? `${count} crooked` : "All straight";
	const number = document.querySelector("[data-count]");
	if (number) {
		number.textContent = count;
		document.querySelector("[data-words]").textContent = count === 1 ? "thing on this page is crooked." : count ? "things on this page are crooked." : "crooked things. Lovely.";
	}
}

function save() {
	const saved = read();
	const done = names.filter((_, index) => straight(things[index]));
	const { all, ...pages } = saved;
	if (!left().length && all) {
		return;
	}
	write({ ...pages, [pagePath]: done });
}

// Only what's on the screen moves. The rest is already as it should be by the time you get there.
function set(thing, on, after = 0) {
	const box = thing.getBoundingClientRect();
	const seen = box.bottom > -40 && box.top < innerHeight + 40;
	for (const part of [thing, thing.tab].filter(Boolean)) {
		if (seen && !reduced) {
			part.style.setProperty("--after", `${Math.round(after)}ms`);
			part.classList.add("t-moving");
			setTimeout(() => part.classList.remove("t-moving"), after + 1000);
		}
		part.classList.toggle("t-straight", on);
	}
}

function straighten(thing, { byKeyboard = false } = {}) {
	if (straight(thing)) {
		return;
	}
	set(thing, true);
	const rest = left();
	says.textContent = `Straightened ${thing.dataset.askew}. ${rest.length ? `${rest.length} left.` : "Everything is straight."}`;
	show();
	save();
	if (byKeyboard) {
		// The button that had the focus is gone, so it moves on to the next one down the page.
		const next = rest.find((other) => thing.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
		(next?.querySelector(":scope > .t-fix") ?? buttons[0]).focus({ preventScroll: !next });
	}
}

function toggleAll(button) {
	const from = button.getBoundingClientRect();
	const fixing = left().length > 0;
	const changing = things.filter((thing) => straight(thing) !== fixing);
	// Everything is measured first, and then moved. The wave spreads out from the button.
	const waits = changing.map((thing) => {
		const box = thing.getBoundingClientRect();
		return Math.min(1100, Math.hypot(box.left - from.left, box.top - from.top) * 0.9);
	});
	for (const [index, thing] of changing.entries()) {
		set(thing, fixing, waits[index]);
	}
	write(fixing ? { all: true } : {});
	says.textContent = fixing ? "Everything is straight." : `${things.length} things are crooked again.`;
	show();
}

if (things.length) {
	for (const [index, thing] of things.entries()) {
		const fix = document.createElement("button");
		fix.type = "button";
		fix.className = "t-fix";
		fix.setAttribute("aria-label", `Straighten ${thing.dataset.askew}`);
		thing.append(fix);
		fix.addEventListener("click", (event) => {
			event.preventDefault();
			event.stopPropagation();
			straighten(thing, { byKeyboard: event.detail === 0 });
		});
		// A link or a button still does its own job on the first click. It's straightened on the way.
		thing.addEventListener("click", () => {
			if (getSelection().isCollapsed) {
				straighten(thing);
			}
		});
		thing.tab?.addEventListener("click", () => straighten(thing));
		const saved = read();
		if (saved.all || saved[pagePath]?.includes(names[index])) {
			for (const part of [thing, thing.tab].filter(Boolean)) {
				part.classList.add("t-straight");
			}
		}
	}
	document.querySelector(".title-wrapper")?.append(status);
	buttons.push(...document.querySelectorAll(".t-all"));
	for (const button of buttons) {
		button.addEventListener("click", () => toggleAll(button));
	}
	show();
}

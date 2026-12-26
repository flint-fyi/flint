import { openExamples } from "/__gallery/kits/cloth/examples.mjs";
import { breakNames, fitName } from "/__gallery/kits/cloth/names.mjs";
import { block } from "/__gallery/kits/cloth/block.mjs";

const root = document.documentElement;
const content = document.querySelector(".sl-markdown-content:has(> .details)");
const title = document.querySelector(".content-panel h1#_top:not(.flint-display)");

function pickCloth(name) {
	const cloths = ["bottle", "plum", "indigo", "brick", "mustard"];
	let sum = 0;
	for (const character of name) {
		sum = (sum * 31 + character.codePointAt(0)) >>> 0;
	}
	return cloths[sum % cloths.length];
}

function blockOf(name, className) {
	const element = document.createElement("div");
	element.className = className;
	element.setAttribute("aria-hidden", "true");
	element.innerHTML = block(name);
	return element;
}

// Turns one triangle around, choosing one that stands out from the cloth behind it.
function sewWrong(svg) {
	const ground = svg.querySelector("rect").getAttribute("class");
	const pieces = [...svg.querySelectorAll("path")].filter(
		(path) => path.getAttribute("d").split("L").length === 3 && path.getAttribute("class") !== ground,
	);
	const piece = pieces.at(Math.floor(pieces.length / 3)) ?? svg.querySelectorAll("path")[4];
	piece.classList.add("wrong-piece");
	// The last thing drawn is on top.
	svg.append(piece.parentElement);
	piece.parentElement.append(piece);
}

// Consecutive short sections with no code of their own become one patchwork.
function buildPatches() {
	let patches;
	for (const heading of content.querySelectorAll(":scope > .level-h2")) {
		const nodes = [heading];
		while (nodes.at(-1).nextElementSibling && !nodes.at(-1).nextElementSibling.matches(".level-h2")) {
			nodes.push(nodes.at(-1).nextElementSibling);
		}
		const body = nodes.slice(1);
		if (!body.every((node) => node.matches("p, ul")) || body.reduce((sum, node) => sum + node.textContent.length, 0) >= 700) {
			patches = undefined;
			continue;
		}
		if (!patches) {
			patches = document.createElement("div");
			patches.className = "patches";
			heading.before(patches);
		}
		const piece = document.createElement("section");
		piece.className = "piece";
		piece.append(...nodes);
		patches.append(piece);
	}
	// The longer of each pair gets the wider patch.
	for (const group of content.querySelectorAll(".patches")) {
		for (let index = 0; index + 1 < group.children.length; index += 2) {
			const [first, second] = [group.children[index], group.children[index + 1]];
			const firstIsLonger = first.textContent.length > second.textContent.length;
			first.classList.add(firstIsLonger ? "wide" : "narrow");
			second.classList.add(firstIsLonger ? "narrow" : "wide");
		}
	}
}

// Hundreds of rules have a block in the tables, so each is pieced as it comes near.
function buildRows() {
	const watcher = new IntersectionObserver((entries) => {
		for (const { isIntersecting, target } of entries) {
			if (isIntersecting) {
				watcher.unobserve(target);
				target.innerHTML = block(target.dataset.name);
			}
		}
	}, { rootMargin: "600px" });
	for (const ruleName of document.querySelectorAll('[class*="_rulesTable_"] td[class*="_ruleNameCell_"] > code')) {
		const patch = document.createElement("div");
		patch.className = "row-block";
		patch.dataset.name = ruleName.textContent.trim().split("/").at(-1);
		patch.setAttribute("aria-hidden", "true");
		ruleName.before(patch);
		watcher.observe(patch);
	}
}

try {
	const name = title?.textContent.trim();
	buildRows();
	breakNames('main h1:not(.flint-display), [class*="_rulesTable_"] code a, .rule-name');
	if (content && title) {
		root.dataset.cloth = pickCloth(name);
		title.closest("main").append(blockOf(name, "rule-block"));
		const room = Number.parseFloat(getComputedStyle(title).paddingInlineEnd);
		fitName(title, (0.56 * title.clientWidth) / (title.clientWidth - room), 80);
		const examples = openExamples(content);
		for (const [index, { heading }] of (examples[0]?.sides ?? []).entries()) {
			const patch = blockOf(name, "verdict-block");
			if (index === 0) {
				sewWrong(patch.firstElementChild);
			}
			heading.append(patch);
		}
		buildPatches();
		// Code too wide for half the page gets all of it.
		const long = examples.map(({ pair }) => [...pair.querySelectorAll("pre")].some((pre) => pre.scrollWidth > pre.clientWidth + 1));
		for (const [index, { pair }] of examples.entries()) {
			pair.classList.toggle("long", long[index]);
		}
	}
	const logo = document.querySelector(".plugin-top-main svg");
	if (logo) {
		logo.replaceWith(blockOf(name.replace(/ Plugin$/, ""), "plugin-block"));
	} else if (title && !content) {
		title.after(blockOf(name, "page-block"));
	}
	for (const card of document.querySelectorAll('[class*="_pluginCard_"]')) {
		card.querySelector("svg")?.replaceWith(blockOf(card.querySelector("a").textContent.trim(), "card-block"));
	}
} finally {
	root.setAttribute("data-ready-quilt", "");
}

// Rest on a patch and it lifts, and its neighbors a little with it.
const quilt = document.querySelector(".hero:has(.quilt)");
if (quilt && !globalThis.gallery.reduced && matchMedia("(hover: hover)").matches) {
	const patches = [...quilt.querySelectorAll(".patch")].map((element) => ({ element, lift: 0, velocity: 0 }));
	let pointer;
	let arrived = 0;
	let last = 0;
	let running = false;

	const measure = () => {
		for (const patch of patches) {
			patch.x = patch.element.offsetLeft + patch.element.offsetWidth / 2;
			patch.y = patch.element.offsetTop + patch.element.offsetHeight / 2;
			patch.size = Math.max(1, patch.element.offsetWidth);
		}
	};

	const frame = (now) => {
		const elapsed = Math.min(0.05, (now - last) / 1000);
		last = now;
		const linger = pointer ? Math.min(1, Math.max(0, now - arrived - 250) / 2500) : 0;
		// A still pointer over patches that have settled needs no more frames.
		let moving = Boolean(pointer) && linger < 1;
		for (const patch of patches) {
			if (patch.size === 1) {
				continue;
			}
			const distance = pointer ? Math.hypot(pointer.x - patch.x, pointer.y - patch.y) / patch.size : 9;
			const target = linger * Math.exp(-distance * distance * 0.9);
			if (target < 0.001 && patch.lift < 0.001) {
				if (patch.lift !== 0) {
					patch.lift = 0;
					patch.velocity = 0;
					patch.element.removeAttribute("style");
				}
				continue;
			}
			// Critically damped, so it eases in and out and never bounces.
			patch.velocity += (9 * (target - patch.lift) - 6 * patch.velocity) * elapsed;
			patch.lift += patch.velocity * elapsed;
			if (Math.abs(patch.velocity) > 0.0005 || Math.abs(target - patch.lift) > 0.001) {
				moving = true;
			}
			const { lift, element } = patch;
			element.style.transform = `translateY(${(-9 * lift).toFixed(2)}px) rotate(${(-7 * lift).toFixed(2)}deg) scale(${(1 + 0.13 * lift).toFixed(4)})`;
			element.style.setProperty("--lift", lift.toFixed(3));
			element.style.zIndex = String(Math.round(lift * 1000));
		}
		running = moving && !document.hidden;
		if (running) {
			requestAnimationFrame(frame);
		}
	};
	const start = () => {
		if (!running) {
			running = true;
			last = performance.now();
			requestAnimationFrame(frame);
		}
	};
	quilt.addEventListener("pointerenter", () => {
		measure();
		arrived = performance.now();
	});
	quilt.addEventListener("pointermove", (event) => {
		const { left, top } = quilt.getBoundingClientRect();
		pointer = { x: event.clientX - left, y: event.clientY - top };
		start();
	});
	quilt.addEventListener("pointerleave", () => {
		pointer = undefined;
		start();
	});
}

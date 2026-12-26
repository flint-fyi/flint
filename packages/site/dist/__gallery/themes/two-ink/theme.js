import { emblem } from "./emblem.mjs";
import { breakName, isRulePage, markVerdicts } from "/__gallery/kits/print/verdicts.mjs";

const root = document.documentElement;
const { reduced } = globalThis.gallery;

try {
	markVerdicts();
	const panel = document.querySelector(".right-sidebar-panel");
	const title = document.querySelector("main h1");
	breakName(title);
	if (panel && title && isRulePage()) {
		const print = document.createElement("div");
		print.className = "emblem";
		print.setAttribute("aria-hidden", "true");
		print.innerHTML = emblem(title.textContent.trim(), globalThis.gallery.mode);
		panel.prepend(print);
		slip(print, [...print.children], 9);
	}
	for (const logo of document.querySelectorAll('[class*="_pluginCard_"] > svg, .plugin-top-main > svg')) {
		const print = document.createElement("div");
		print.className = "emblem emblem-small";
		print.setAttribute("aria-hidden", "true");
		const name = logo.parentElement.querySelector('[class*="_name_"] a')?.textContent ?? title.textContent.replace(/ Plugin$/, "");
		print.innerHTML = emblem(name.trim(), globalThis.gallery.mode);
		logo.replaceWith(print);
	}
} finally {
	root.setAttribute("data-ready-two-ink", "");
}

const plates = document.querySelector(".plates");
if (plates) {
	slip(plates, [...plates.children], 48);
}

// While the pointer rests on a print, its two plates part along the line from its middle to the pointer.
// They part further the longer it stays, and ease back together once it leaves.
function slip(element, [blue, coral], furthest) {
	if (reduced || !matchMedia("(hover: hover)").matches) {
		return;
	}
	const settled = furthest > 20 ? { blue: [5, -3], coral: [-3, 3] } : { blue: [0, 0], coral: [0, 0] };
	const goal = { x: 0, y: 0 };
	const now = { x: 0, y: 0 };
	const speed = { x: 0, y: 0 };
	let pointer;
	let entered = 0;
	let last = 0;
	let frame = 0;

	const step = (time) => {
		const elapsed = Math.min(0.04, (time - last) / 1000);
		last = time;
		const stay = pointer ? (time - entered) / 1000 - 0.25 : 0;
		if (stay > 0) {
			const angle = Math.atan2(pointer.y, pointer.x);
			const amount = furthest * (1 - Math.exp(-stay / 3.2));
			goal.x = Math.cos(angle) * amount;
			goal.y = Math.sin(angle) * amount;
		} else {
			goal.x = 0;
			goal.y = 0;
		}
		let moving = Boolean(pointer);
		for (const axis of ["x", "y"]) {
			// Critically damped, so it never swings past.
			speed[axis] += ((goal[axis] - now[axis]) * 5 - speed[axis] * 4.5) * elapsed;
			now[axis] += speed[axis] * elapsed;
			moving ||= Math.abs(now[axis]) > 0.05 || Math.abs(speed[axis]) > 0.05;
		}
		blue.style.transform = `translate(${settled.blue[0] - now.x * 0.4}px, ${settled.blue[1] - now.y * 0.4}px)`;
		coral.style.transform = `translate(${settled.coral[0] + now.x}px, ${settled.coral[1] + now.y}px)`;
		frame = moving ? requestAnimationFrame(step) : 0;
	};
	const start = () => {
		if (!frame) {
			last = performance.now();
			frame = requestAnimationFrame(step);
		}
	};
	let bounds;
	element.addEventListener("pointerenter", () => {
		bounds = element.getBoundingClientRect();
		entered = performance.now();
	});
	element.addEventListener("pointermove", (event) => {
		bounds ??= element.getBoundingClientRect();
		if (!pointer) {
			entered = performance.now();
		}
		pointer = { x: event.clientX - bounds.x - bounds.width / 2, y: event.clientY - bounds.y - bounds.height / 2 };
		start();
	});
	element.addEventListener("pointerleave", () => {
		pointer = undefined;
		bounds = undefined;
	});
	addEventListener("scroll", () => (bounds = undefined), { passive: true });
}

// Two registration marks, one an ink behind the other, move to the current section in the contents.
const nav = document.querySelector(".right-sidebar starlight-toc nav");
if (nav) {
	const mark = '<svg class="register" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="6"/><path d="M0 11h22M11 0v22"/></svg>';
	nav.insertAdjacentHTML("beforeend", mark + mark);
	const marks = nav.querySelectorAll(".register");
	const move = () => {
		const current = nav.querySelector('a[aria-current="true"]');
		if (!current) {
			return;
		}
		const top = current.offsetTop + current.offsetHeight / 2 - 11;
		marks.forEach((element, index) => {
			element.style.transform = `translate(${index * 1.5}px, ${top + index * 1.5}px)`;
			element.dataset.shown = "";
		});
	};
	new MutationObserver(move).observe(nav, { attributeFilter: ["aria-current"], subtree: true });
	move();
	document.fonts.ready.then(move);
}

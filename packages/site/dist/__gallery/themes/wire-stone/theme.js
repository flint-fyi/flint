import { hash, mark, underlineReports } from "../../kits/render/kit.mjs";
import { draw, ready, rest } from "./stone.js";

const { mode, pagePath } = globalThis.gallery;
const root = document.documentElement;
const look = { accent: "#ff4b1f", ink: mode === "dark" ? "#f3f3f1" : "#0b0b0c" };
const stone = ready();

// The view a name gets: any way around, never quite from above or below.
function anglesOf(name) {
	const value = hash(name);
	const part = (shift) => ((value >>> shift) & 1023) / 1023;
	return [part(0) * 1.1 - 0.55, part(11) * Math.PI * 2, part(21) * 1.2 - 0.6];
}

function drawIn(canvas, angles) {
	const { clientHeight: height, clientWidth: width } = canvas;
	if (!width) {
		return;
	}
	const ratio = Math.min(devicePixelRatio, 2);
	canvas.width = width * ratio;
	canvas.height = height * ratio;
	const pen = canvas.getContext("2d");
	pen.scale(ratio, ratio);
	const scale = Math.min(width, height) * 0.39;
	draw(pen, stone, { ...look, angles, scale, weight: Math.max(0.42, scale / 175), x: width / 2, y: height / 2 });
}

const views = [[-0.12, 0.5, -0.24], [-0.12, 2.07, -0.24], [-1.15, 0.5, 0.3], [0.25, 3.9, 0.5]];
const small = [];
for (const canvas of document.querySelectorAll("[data-view]")) {
	small.push([canvas, views[canvas.dataset.view]]);
}
for (const canvas of document.querySelectorAll("[data-rule]")) {
	small.push([canvas, anglesOf(`/rules/${canvas.dataset.rule}/`)]);
}
if (!root.hasAttribute("data-has-hero")) {
	const add = (parent, name, where) => {
		if (parent) {
			const canvas = document.createElement("canvas");
			canvas.className = name;
			canvas.setAttribute("aria-hidden", "true");
			parent[where](canvas);
			small.push([canvas, anglesOf(pagePath)]);
		}
	};
	add(document.querySelector(".right-sidebar-panel"), "w-small", "prepend");
	add(document.querySelector("main .content-panel:first-of-type h1")?.parentElement, "w-corner", "append");
}
const drawSmall = () => {
	for (const [canvas, angles] of small) {
		drawIn(canvas, angles);
	}
};
drawSmall();
let last = innerWidth;
addEventListener("resize", () => {
	if (innerWidth !== last) {
		last = innerWidth;
		drawSmall();
	}
});

// Both examples show, one after the other, under their own names.
for (const panel of document.querySelectorAll('.k-verdicts > [role="tabpanel"]')) {
	const label = document.createElement("p");
	label.className = "w-label not-content";
	label.innerHTML = mark(panel.classList.contains("k-bad") ? "bad" : "good");
	label.append(panel.classList.contains("k-bad") ? "Incorrect" : "Correct");
	panel.prepend(label);
}

function addTurning() {
	const box = document.querySelector(".w-stone");
	if (!box) {
		return;
	}
	const svg = box.querySelector("svg");
	const canvas = box.querySelector("canvas");
	const range = box.querySelector("input");
	const pen = canvas.getContext("2d");
	const angles = [...rest];
	let around = 0;
	let asked = false;
	let place;
	const measure = () => {
		// Room on every side, since other views are wider than the first.
		const [bounds, shown] = [box.getBoundingClientRect(), svg.getBoundingClientRect()];
		const size = shown.width / svg.viewBox.baseVal.width;
		const across = Math.ceil(shown.height * 1.3);
		const ratio = Math.min(devicePixelRatio, 1.5);
		const [x, y] = [shown.left - bounds.left - svg.viewBox.baseVal.x * size, shown.top - bounds.top - svg.viewBox.baseVal.y * size];
		canvas.width = canvas.height = across * ratio;
		canvas.style.cssText = `inline-size:${across}px;block-size:${across}px;left:${x - across / 2}px;top:${y - across / 2}px;max-inline-size:none`;
		place = { half: across / 2, ratio, scale: 420 * size, weight: 1.15 * size };
	};
	const paint = () => {
		asked = false;
		place ?? measure();
		pen.setTransform(place.ratio, 0, 0, place.ratio, 0, 0);
		pen.clearRect(0, 0, place.half * 2, place.half * 2);
		draw(pen, stone, { ...look, angles: [angles[0], angles[1] + around, angles[2]], scale: place.scale, weight: place.weight, x: place.half, y: place.half });
		svg.style.visibility = "hidden";
	};
	const ask = () => {
		if (!asked) {
			asked = true;
			requestAnimationFrame(paint);
		}
	};
	addEventListener("resize", () => {
		if (place) {
			place = undefined;
			ask();
		}
	});
	range.addEventListener("input", () => {
		around = (range.value * Math.PI) / 180;
		ask();
	});
	let held;
	box.addEventListener("pointerdown", (event) => {
		if (!event.button && !event.target.closest(".w-turn")) {
			box.setPointerCapture(event.pointerId);
			held = [event.clientX, event.clientY];
		}
	});
	box.addEventListener("pointermove", (event) => {
		if (held) {
			around += (event.clientX - held[0]) * 0.007;
			if (event.pointerType !== "touch") {
				angles[0] = Math.max(-1.2, Math.min(1.2, angles[0] + (event.clientY - held[1]) * 0.006));
			}
			held = [event.clientX, event.clientY];
			const degrees = (around * 180) / Math.PI;
			range.value = Math.round(((((degrees + 180) % 360) + 360) % 360) - 180);
			ask();
		}
	});
	for (const kind of ["pointerup", "pointercancel"]) {
		box.addEventListener(kind, () => {
			held = undefined;
		});
	}
	root.dataset.wire = "";
}

addTurning();
underlineReports();

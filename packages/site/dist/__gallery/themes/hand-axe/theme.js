import { underlineReports } from "../../kits/museum/kit.mjs";
import { createStone } from "./stone.js";

const { mode, reduced } = globalThis.gallery;
const root = document.documentElement;
const rest = 0.3;

// The stone turns once on the way down the page, and shows the same face at the top and the bottom.
async function turnStone() {
	const hold = document.querySelector(".a-hold");
	if (!hold || reduced) {
		return;
	}
	const stage = hold.closest(".a-stage");
	const large = hold.querySelector("canvas");
	const slots = [...document.querySelectorAll(".a-slot")];
	const wide = matchMedia("(min-width: 60rem)");
	const hidden = document.createElement("canvas");

	let drawLarge;
	let drawSmall;
	let place;
	let now;
	let glint = [0, 0];
	let wanted = [0, 0];
	let last;
	let asked = false;
	const shown = new Set();

	const measure = () => {
		const ratio = Math.min(devicePixelRatio, 1.5);
		if (wide.matches) {
			const [clientWidth, clientHeight] = [large.clientWidth, large.clientHeight];
			large.width = clientWidth * ratio;
			large.height = clientHeight * ratio;
			const still = hold.querySelector(".a-still");
			place = { height: still.offsetHeight, room: hold.offsetHeight, top: still.offsetTop, width: clientWidth };
		} else {
			place = { slots: slots.map((canvas) => ({ canvas, height: canvas.clientHeight, width: canvas.clientWidth })) };
			for (const { canvas, height, width } of place.slots) {
				// Clears it, so the still picture stands in until the next frame.
				canvas.style.backgroundImage = "";
				canvas.width = width * ratio;
				canvas.height = height * ratio;
			}
		}
		const box = stage.getBoundingClientRect();
		place.from = box.top + scrollY;
		place.far = Math.max(1, box.height - innerHeight);
	};
	const paint = (time) => {
		asked = false;
		const seconds = Math.min(0.05, (time - (last ?? time - 16)) / 1000);
		last = time;
		if (!place) {
			measure();
		}
		const target = Math.min(1, Math.max(0, scrollY / (place.from + place.far)));
		now ??= target;
		// Follows the page closely, but turns through what a wheel skips.
		now += (target - now) * (1 - Math.exp(-seconds * 11));
		glint = glint.map((value, at) => value + (wanted[at] - value) * (1 - Math.exp(-seconds * 1.6)));
		const angle = rest + now * Math.PI * 2;
		if (wide.matches) {
			const over = Math.max(0, place.height - place.room + place.top + 28);
			drawLarge({ angle, height: place.height, lean: 0, light: glint, x: place.width / 2, y: place.top + place.height / 2 - over * now });
		} else {
			for (const { canvas, height, width } of place.slots) {
				if (!shown.has(canvas) || !width) {
					continue;
				}
				hidden.width = canvas.width;
				hidden.height = canvas.height;
				hidden.style.cssText = `width:${width}px;height:${height}px`;
				drawSmall({ angle, height: height * 0.98, light: glint, size: [width, height], x: width / 2, y: height / 2 });
				const pen = canvas.getContext("2d");
				canvas.style.backgroundImage = "none";
				pen.clearRect(0, 0, canvas.width, canvas.height);
				pen.drawImage(hidden, 0, 0);
			}
		}
		root.dataset.stone = "";
		if (Math.abs(target - now) > 0.00005 || glint.some((value, at) => Math.abs(wanted[at] - value) > 0.004)) {
			ask();
		} else {
			last = undefined;
		}
	};
	const ask = () => {
		if (!asked && shown.size && (wide.matches ? drawLarge : drawSmall)) {
			asked = true;
			requestAnimationFrame(paint);
		}
	};
	const start = async () => {
		place = undefined;
		if (wide.matches) {
			drawLarge ??= await createStone(large, { mode });
		} else {
			drawSmall ??= await createStone(hidden, { mode });
		}
		ask();
	};
	const watch = new IntersectionObserver((entries) => {
		for (const { isIntersecting, target } of entries) {
			shown[isIntersecting ? "add" : "delete"](target);
		}
		ask();
	});
	for (const canvas of [large, ...slots]) {
		watch.observe(canvas);
	}
	addEventListener("scroll", ask, { passive: true });
	addEventListener("resize", () => {
		place = undefined;
		ask();
	});
	wide.addEventListener("change", start);
	// The light leans slowly toward the pointer, so the rings glint.
	addEventListener(
		"pointermove",
		({ clientX, clientY, pointerType }) => {
			if (pointerType === "mouse") {
				wanted = [(clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1];
				ask();
			}
		},
		{ passive: true },
	);
	await start();
}

if (document.readyState === "complete") {
	turnStone();
} else {
	addEventListener("load", turnStone);
}
underlineReports();

// Each page gets one of the stone's edges, and always the same one.
if (!root.hasAttribute("data-has-hero")) {
	let sum = 0;
	for (const character of globalThis.gallery.pagePath) {
		sum = (sum * 31 + character.codePointAt(0)) >>> 0;
	}
	root.dataset.edge = String(sum % 6);
}

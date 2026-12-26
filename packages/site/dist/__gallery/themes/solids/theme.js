import { animate, plugin, underlineReports } from "../../kits/render/kit.mjs";

const { mode, reduced } = globalThis.gallery;

const known = ["astro", "browser", "changesets", "css", "flint", "json", "jsx", "md", "next", "node", "nuxt", "package-json", "react", "solid", "spelling", "svelte", "ts", "vitest", "vue", "yaml"];
const title = document.querySelector("main .content-panel h1");
if (title && known.includes(plugin)) {
	const image = new Image(360, 360);
	image.className = "s-solid";
	image.alt = "";
	image.src = new URL(`solids/${plugin}-${mode}.webp`, import.meta.url);
	title.before(image);
}
underlineReports();

// Where each solid is across the picture, and the part of the picture that its turning can change.
const columns = [[0, 0.21], [0.17, 0.36], [0.32, 0.53], [0.47, 0.68], [0.65, 0.84], [0.81, 1]];

async function addTurning() {
	const row = document.querySelector(".s-row");
	if (!row || reduced || !matchMedia("(hover: hover)").matches) {
		return;
	}
	const { Solids } = await import("./solids.js");
	const response = await fetch(new URL(`row-${mode}.webp`, import.meta.url));
	const picture = await createImageBitmap(await response.blob());
	const tabs = [...row.querySelectorAll('[role="tab"]')];
	const turns = columns.map(() => 0);
	const speeds = columns.map(() => 0);
	const goals = columns.map(() => 0);
	const settled = columns.map(() => 100);
	let canvas = row.querySelector("canvas");
	let slow = 0;
	let solids;

	const stop = () => {
		if (!solids) {
			return;
		}
		const next = canvas.cloneNode();
		delete next.dataset.drawn;
		canvas.replaceWith(next);
		canvas = next;
		const last = solids;
		solids = undefined;
		last.free();
		turns.fill(0);
		speeds.fill(0);
		goals.fill(0);
		settled.fill(100);
	};
	const start = () => {
		if (solids || slow > 12) {
			return;
		}
		try {
			solids = new Solids(canvas, { mode });
			const width = Math.min(1400, row.firstElementChild.clientWidth);
			solids.resize(width, Math.round(width / 3), picture);
			canvas.addEventListener("webglcontextlost", stop);
			canvas.dataset.drawn = "";
		} catch {
			slow = 100;
			stop();
		}
	};

	let before;
	const run = animate((seconds, now) => {
		if (!solids) {
			return false;
		}
		// A graphics card that can't keep up gets the still picture back.
		slow = before && now - before > 45 && now - before < 400 ? slow + 1 : Math.max(0, slow - 0.5);
		before = now;
		if (slow > 12) {
			stop();
			return false;
		}
		let going = false;
		for (const [index, [from, to]] of columns.entries()) {
			const away = goals[index] - turns[index];
			speeds[index] += (away * 9 - speeds[index] * 6) * seconds;
			turns[index] += speeds[index] * seconds;
			const moving = Math.abs(away) > 0.002 || Math.abs(speeds[index]) > 0.002;
			settled[index] = moving ? 0 : settled[index] + 1;
			if (settled[index] >= 110) {
				continue;
			}
			going = true;
			const { width } = canvas;
			solids.draw({ from: Math.floor(from * width), mixing: moving ? 0.17 : Math.max(0.015, 0.17 / (1 + settled[index] * 0.15)), to: Math.ceil(to * width), turns });
		}
		solids.present();
		if (!going) {
			before = undefined;
		}
		return going;
	});

	for (const [index, tab] of tabs.entries()) {
		let entering;
		tab.addEventListener("pointermove", (event) => {
			if (event.pointerType === "touch") {
				return;
			}
			const { left, width } = tab.getBoundingClientRect();
			const wanted = ((event.clientX - left) / width - 0.5) * 0.9;
			if (goals[index]) {
				goals[index] = wanted || 0.001;
				run();
				return;
			}
			entering ??= setTimeout(() => {
				entering = undefined;
				start();
				goals[index] = wanted || 0.001;
				run();
			}, 220);
		}, { passive: true });
		tab.addEventListener("pointerleave", () => {
			clearTimeout(entering);
			entering = undefined;
			goals[index] = 0;
			run();
		});
	}
	const idle = globalThis.requestIdleCallback ?? ((call) => setTimeout(call, 300));
	new IntersectionObserver((entries) => {
		if (entries.at(-1).isIntersecting) {
			idle(start);
		} else {
			stop();
		}
	}).observe(row);
	let last = innerWidth;
	addEventListener("resize", () => {
		if (last !== innerWidth) {
			last = innerWidth;
			stop();
		}
	});
}
addTurning().catch(() => {});

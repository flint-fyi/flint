import { animate, plugin, rule, underlineReports } from "../../kits/render/kit.mjs";
import "../../kits/render/popover.js";

const { mode, reduced } = globalThis.gallery;
const root = document.documentElement;

// Light across the top of every page, from another part of the picture for each plugin.
const stops = ["json", "md", "package-json", "ts", "yaml", "browser", "flint", "jsx", "node", "spelling", "astro", "changesets", "css", "next", "nuxt", "react", "solid", "svelte", "vitest", "vue"];
const frame = document.querySelector(":root:not([data-has-hero]) .main-frame");
if (frame && !frame.querySelector('[class*="_playground_"]')) {
	const cast = document.createElement("div");
	cast.className = "g-cast";
	const at = stops.indexOf(plugin);
	if (at >= 0) {
		cast.style.setProperty("--down", `${8 + ((at * 37) % 84)}%`);
		cast.style.setProperty("--across", `${20 + ((at * 23) % 60)}%`);
		cast.classList.toggle("g-turned", at % 2 === 0);
	}
	frame.prepend(cast);
}
if (rule) {
	const title = document.querySelector("main .content-panel h1");
	const [lede, details] = [".lede", ".details"].map((name) => document.querySelector(`main ${name}`));
	if (title && details) {
		const facts = document.createElement("div");
		facts.className = "g-facts sl-markdown-content";
		facts.append(...[lede, details].filter(Boolean));
		title.after(facts);
		root.classList.add("g-rule");
	}
}
underlineReports();

function addTurning() {
	const box = document.querySelector(".g-stone");
	if (!box) {
		return;
	}
	const range = box.querySelector("input");
	const smooth = 48;
	let around = 0;
	let broken = false;
	let canvas;
	let coarse = 1;
	let count = 0;
	let glass;
	let held;
	let loading;
	let speed = 0;
	let tilt = 0;
	let angles;

	const free = () => {
		if (!glass) {
			return;
		}
		// The last picture stays where it was, as a picture.
		const last = glass;
		glass = undefined;
		const copy = document.createElement("canvas");
		copy.width = canvas.width;
		copy.height = canvas.height;
		last.draw(angles());
		copy.getContext("2d").drawImage(canvas, 0, 0);
		canvas.replaceWith(copy);
		canvas = copy;
		last.free();
	};
	const start = async () => {
		if (glass || broken) {
			return;
		}
		loading ??= import("./glass.js");
		try {
			const { Glass, rest } = await loading;
			if (glass) {
				return;
			}
			angles = () => [rest[0] + tilt, rest[1] + around, rest[2]];
			const next = document.createElement("canvas");
			next.setAttribute("aria-hidden", "true");
			glass = new Glass(next, { center: [0.36, 0.45], mode, scale: 0.34 });
			const mine = glass;
			next.addEventListener("webglcontextlost", () => {
				if (glass === mine) {
					glass = undefined;
					next.remove();
				}
			});
			size(1);
			glass.draw(angles());
			if (canvas) {
				canvas.replaceWith(next);
			} else {
				box.querySelector(".g-still").after(next);
			}
			canvas = next;
		} catch {
			broken = true;
		}
	};
	const size = (ratio) => {
		const most = Math.min(devicePixelRatio, 1.5);
		glass.resize(Math.round(box.clientWidth * Math.min(most, ratio) * coarse), Math.round(box.clientHeight * Math.min(most, ratio) * coarse));
	};
	let before;
	let slow = 0;
	let drawn;
	const run = animate((seconds, now) => {
		if (!glass) {
			return false;
		}
		if (!held && Math.abs(speed) > 0.01) {
			around += speed * seconds;
			speed *= Math.exp(-seconds * 2.4);
		} else if (!held) {
			speed = 0;
		}
		const place = `${tilt} ${around}`;
		if (place === drawn) {
			// At rest it gets sharper for a moment, and then it's a still picture again.
			if (count === 0) {
				size(1.5);
			}
			glass.draw(angles(), { more: count > 0 });
			count += 1;
			before = undefined;
			return Boolean(held) || count < smooth;
		}
		slow = before && now - before > 40 ? slow + 1 : 0;
		before = now;
		if (slow > 6 && coarse > 0.5) {
			coarse *= 0.75;
			slow = 0;
		}
		size(1);
		glass.draw(angles());
		drawn = place;
		count = 0;
		return true;
	});
	const show = () => {
		const degrees = (around * 180) / Math.PI;
		range.value = Math.round(((((degrees + 180) % 360) + 360) % 360) - 180);
	};
	range.addEventListener("input", async () => {
		await start();
		around = (range.value * Math.PI) / 180;
		run();
	});
	box.addEventListener("pointerdown", (event) => {
		if (event.button) {
			return;
		}
		event.preventDefault();
		box.setPointerCapture(event.pointerId);
		held = { at: event.timeStamp, x: event.clientX, y: event.clientY };
		speed = 0;
		start().then(run);
	});
	box.addEventListener("pointermove", (event) => {
		if (!held) {
			return;
		}
		const [across, down] = [event.clientX - held.x, event.clientY - held.y];
		const seconds = Math.max(0.008, (event.timeStamp - held.at) / 1000);
		around += across * 0.006;
		tilt = event.pointerType === "touch" ? tilt : Math.max(-1, Math.min(1, tilt + down * 0.005));
		speed = reduced ? 0 : speed * 0.6 + Math.max(-3, Math.min(3, (across * 0.006) / seconds)) * 0.4;
		held = { at: event.timeStamp, x: event.clientX, y: event.clientY };
		show();
		run();
	});
	for (const kind of ["pointerup", "pointercancel"]) {
		box.addEventListener(kind, (event) => {
			if (held && event.timeStamp - held.at > 80) {
				speed = 0;
			}
			held = undefined;
			run();
		});
	}
	// Ready before it's needed, without drawing anything.
	box.addEventListener("pointerenter", () => {
		loading ??= import("./glass.js");
	}, { once: true });
	new IntersectionObserver((entries) => {
		if (!entries.at(-1).isIntersecting) {
			free();
		}
	}).observe(box);
	let last = innerWidth;
	addEventListener("resize", () => {
		if (last !== innerWidth) {
			last = innerWidth;
			count = 0;
			run();
		}
	});
}
addTurning();

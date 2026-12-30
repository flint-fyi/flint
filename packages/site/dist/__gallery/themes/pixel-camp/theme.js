import { plugin, underlineReports } from "../../kits/render/kit.mjs";

const { mode, reduced } = globalThis.gallery;

// Every page but the homepage and the playground ends at a stretch of the trail, one for each plugin in the sidebar's order.
const stops = ["json", "md", "package-json", "ts", "yaml", "browser", "flint", "jsx", "node", "spelling", "astro", "changesets", "css", "next", "nuxt", "react", "solid", "svelte", "vitest", "vue"];
const frame = document.querySelector(":root:not([data-has-hero]) .main-frame");
if (frame && !frame.querySelector('[class*="_playground_"]')) {
	const trail = document.createElement("div");
	trail.className = "m-trail";
	const at = stops.indexOf(plugin);
	trail.style.setProperty("--stop", at < 0 ? 5 : at);
	frame.append(trail);
}
underlineReports();

// When the pointer stays near the camp, the fire flickers and the smoke rises. Otherwise it's a painting.
function lightFire() {
	const canvas = document.querySelector(".m-land canvas");
	if (!canvas || reduced) {
		return;
	}
	const hero = canvas.closest(".k-hero");
	const pen = canvas.getContext("2d");
	const count = 24;
	let at = 0;
	let near = false;
	let reel;
	let timer;
	const stop = () => {
		clearInterval(timer);
		timer = undefined;
	};
	const next = () => {
		// It finishes the puff it's on, so that it ends on the picture it started from.
		if ((!near && at % count === 0) || document.hidden) {
			stop();
			return;
		}
		at += 1;
		const picture = at % count;
		pen.drawImage(reel, (picture % 6) * 96, Math.floor(picture / 6) * 130, 96, 130, 0, 0, 96, 130);
		canvas.dataset.drawn = "";
	};
	const start = async () => {
		if (!reel) {
			const image = new Image();
			image.src = new URL(`reel-${mode}.webp`, import.meta.url);
			await image.decode();
			reel = image;
		}
		if (near) {
			timer ??= setInterval(next, 260);
		}
	};
	let waiting;
	hero.addEventListener("pointermove", (event) => {
		const { left, top } = canvas.getBoundingClientRect();
		const close = Math.hypot(event.clientX - left - 50, (event.clientY - top - 220) * 1.3) < 210;
		if (close === near) {
			return;
		}
		near = close;
		clearTimeout(waiting);
		if (near) {
			waiting = setTimeout(start, 250);
		}
	}, { passive: true });
	hero.addEventListener("pointerleave", () => {
		near = false;
		clearTimeout(waiting);
	});
	new IntersectionObserver((entries) => {
		if (!entries.at(-1).isIntersecting) {
			stop();
		}
	}).observe(canvas);
}
lightFire();

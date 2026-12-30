import { hash, underlineReports } from "../../kits/museum/kit.mjs";

const { mode, pagePath } = globalThis.gallery;
const root = document.documentElement;
const kinds = ["hand-axe", "scraper", "leaf-point", "ovate", "arrowhead", "tranchet", "borer", "sickle"];

// The label: this page's own stone, the rule's facts, and what's on the page
function writeLabel() {
	const panel = document.querySelector(".right-sidebar-panel");
	const content = document.querySelector("main .sl-markdown-content");
	if (!panel || !content || root.hasAttribute("data-has-hero")) {
		return;
	}
	const facts = content.querySelector(":scope > .details");
	const label = document.createElement("div");
	label.className = "s-label";
	const canvas = document.createElement("canvas");
	canvas.className = "s-drawing";
	canvas.setAttribute("aria-hidden", "true");
	canvas.width = canvas.height = 1;
	label.append(canvas);

	// Beside the text when there's room, and above it when there isn't
	const wide = matchMedia("(min-width: 72rem)");
	const place = () => {
		if (facts) {
			label.append(facts);
		}
		if (wide.matches) {
			panel.prepend(label);
		} else if (facts) {
			content.querySelector(":scope > .lede").after(label);
		} else {
			label.remove();
		}
	};
	place();
	wide.addEventListener("change", place);

	const seed = hash(pagePath);
	const start = () => {
		const worker = new Worker(new URL("drawing.js", import.meta.url), { type: "module" });
		worker.addEventListener("message", ({ data: { height, ink, width } }) => {
			worker.terminate();
			const image = new ImageData(width, height);
			const [red, green, blue] = mode === "dark" ? [232, 240, 248] : [18, 28, 44];
			for (let at = 0; at < ink.length; at += 1) {
				image.data.set([red, green, blue, ink[at]], at * 4);
			}
			canvas.width = width;
			canvas.height = height;
			canvas.getContext("2d").putImageData(image, 0, 0);
			canvas.dataset.drawn = "";
		});
		worker.postMessage({ kind: kinds[seed % kinds.length], night: mode === "dark", seed: (seed >>> 5) % 100000, tall: wide.matches ? 380 : 270 });
	};
	if (document.readyState === "complete") {
		start();
	} else {
		addEventListener("load", start, { once: true });
	}
}

try {
	writeLabel();
} finally {
	root.setAttribute("data-ready-specimen-drawer", "");
}
underlineReports();

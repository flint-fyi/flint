import { breakNames, fitName } from "/__gallery/kits/cloth/names.mjs";

const root = document.documentElement;
const { mode } = globalThis.gallery;

// How worn each link is, from 0 to 1. Every visit and click takes off a little more color.
const storageKey = "flint-selvedge-wear";
function readWear() {
	try {
		return JSON.parse(localStorage.getItem(storageKey)) ?? {};
	} catch {
		return {};
	}
}
const uses = readWear();
const pathOf = (link) => (link.origin === location.origin ? link.pathname.toLowerCase() : link.href);
const wearOf = (path) => 1 - 0.82 ** (uses[path] ?? 0);
function use(path) {
	uses[path] = (uses[path] ?? 0) + 1;
	localStorage.setItem(storageKey, JSON.stringify(uses));
}
use(globalThis.gallery.pagePath.toLowerCase());
const links = document.querySelectorAll("a.sl-link-button, .edge-nav a, .sidebar-content a, .sl-markdown-content a[href]");
for (const link of links) {
	const wear = wearOf(pathOf(link));
	if (wear > 0) {
		link.style.setProperty("--wear", wear.toFixed(2));
	}
}
document.addEventListener("click", (event) => {
	const link = event.target.closest?.("a[href]");
	if (link && !link.hash) {
		use(pathOf(link));
	}
});

breakNames('main h1:not(.flint-display), [class*="_rulesTable_"] code a');
const title = document.querySelector(".content-panel h1#_top:not(.flint-display)");
if (title) {
	fitName(title, 0.6, 44);
}

// On wide windows a rule's facts are a patch sewn beside its title, above the contents.
const details = document.querySelector(".sl-markdown-content > .details");
const contents = document.querySelector(".right-sidebar-panel .sl-container");
if (details && contents) {
	const wide = matchMedia("(width >= 72rem)");
	const lede = details.previousElementSibling;
	const place = () => {
		if (wide.matches) {
			contents.prepend(details);
		} else {
			lede.after(details);
		}
	};
	place();
	wide.addEventListener("change", place);
}
root.setAttribute("data-ready-selvedge", "");

// Rubbing the pocket wears it through to its pale side. It remembers where it's been rubbed.
const pocket = document.querySelector(".pocket");
if (pocket && !globalThis.gallery.reduced && matchMedia("(hover: hover)").matches) {
	const columns = 46;
	const rows = 54;
	const rubbedKey = "flint-selvedge-pocket";
	const cells = new Float32Array(columns * rows);
	const saved = localStorage.getItem(rubbedKey);
	if (saved?.length === cells.length) {
		for (let index = 0; index < cells.length; index += 1) {
			cells[index] = (saved.charCodeAt(index) - 48) / 60;
		}
	}
	const canvas = document.createElement("canvas");
	canvas.width = 460;
	canvas.height = 540;
	const context = canvas.getContext("2d");
	const mask = Object.assign(document.createElement("canvas"), { height: rows, width: columns });
	const maskContext = mask.getContext("2d");
	const maskData = maskContext.createImageData(columns, rows);
	let worn;
	let pointer;
	let entered = 0;
	let last = 0;
	let running = false;

	const draw = () => {
		for (let index = 0; index < cells.length; index += 1) {
			maskData.data[index * 4 + 3] = cells[index] * 255;
		}
		maskContext.putImageData(maskData, 0, 0);
		context.globalCompositeOperation = "copy";
		context.imageSmoothingQuality = "high";
		context.drawImage(mask, 0, 0, canvas.width, canvas.height);
		context.globalCompositeOperation = "source-in";
		context.drawImage(worn, 0, 0, canvas.width, canvas.height);
	};
	const frame = (now) => {
		const elapsed = Math.min(0.05, (now - last) / 1000);
		last = now;
		let rubbed = 0;
		const pressure = pointer ? Math.min(1, Math.max(0, now - entered - 250) / 1200) : 0;
		if (pressure > 0) {
			const centerX = pointer.x * columns;
			const centerY = pointer.y * rows;
			for (let y = Math.max(0, Math.floor(centerY - 11)); y < Math.min(rows, centerY + 11); y += 1) {
				for (let x = Math.max(0, Math.floor(centerX - 11)); x < Math.min(columns, centerX + 11); x += 1) {
					const distance = ((x + 0.5 - centerX) ** 2 + (y + 0.5 - centerY) ** 2) / 38;
					const index = y * columns + x;
					const change = (1 - cells[index]) * Math.exp(-distance);
					cells[index] += change * pressure * 0.8 * elapsed;
					rubbed = Math.max(rubbed, change);
				}
			}
			draw();
		}
		// Once the cloth under a still pointer is as pale as it gets, there's nothing left to draw.
		running = Boolean(pointer) && (pressure < 1 || rubbed > 0.01) && !document.hidden;
		if (running) {
			requestAnimationFrame(frame);
		}
	};
	const start = () => {
		if (!running && worn) {
			running = true;
			last = performance.now();
			requestAnimationFrame(frame);
		}
	};
	const load = async () => {
		const image = new Image();
		image.src = new URL(`./art/pocket-${mode}-worn.webp`, import.meta.url);
		await image.decode();
		worn = image;
		draw();
		pocket.append(canvas);
		if (pointer) {
			start();
		}
	};
	let loading = false;
	const loadOnce = () => {
		if (!loading) {
			loading = true;
			load();
		}
	};
	if (saved) {
		loadOnce();
	}
	const track = (event) => {
		const box = pocket.getBoundingClientRect();
		pointer = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
		start();
	};
	pocket.addEventListener("pointerenter", (event) => {
		loadOnce();
		entered = performance.now();
		track(event);
	});
	pocket.addEventListener("pointermove", track);
	pocket.addEventListener("pointerleave", () => {
		pointer = undefined;
		localStorage.setItem(rubbedKey, String.fromCharCode(...Array.from(cells, (cell) => 48 + Math.round(cell * 60))));
	});
}

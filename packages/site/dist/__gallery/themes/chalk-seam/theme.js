import { facts, rulePage } from "/__gallery/kits/stone/rules.js";

rulePage();

const header = document.querySelector("header.header");
const stones = document.createElement("div");
stones.className = "stones";
stones.dataset.glint = "";
header.append(stones);

// Light catches the stones near the pointer once it has stayed a moment, and keeps growing while it stays.
if (!globalThis.gallery.reduced && matchMedia("(hover: hover)").matches) {
	for (const seam of document.querySelectorAll("[data-glint]")) {
		const listener = seam === stones ? header : seam;
		const layer = document.createElement("div");
		layer.className = "glow";
		layer.innerHTML = "<i></i>";
		const glow = layer.firstElementChild;
		let arrived = 0;
		let inside = false;
		let last = 0;
		let left = 0;
		let light = 0;
		let running = false;
		let target = 0;
		let x = 0;
		const frame = (now) => {
			const elapsed = Math.min(0.05, (now - last) / 1000);
			last = now;
			const stayed = now - arrived;
			const wanted = !inside || stayed < 250 ? 0 : 0.55 + 0.45 * Math.min(1, stayed / 6000);
			light += (wanted - light) * (1 - Math.exp(-elapsed * 1.9));
			x += (target - x) * (1 - Math.exp(-elapsed * 1.8));
			glow.style.opacity = light.toFixed(3);
			glow.style.transform = `translateX(${x.toFixed(1)}px)`;
			glow.style.setProperty("--glow-back", `${(-x).toFixed(1)}px`);
			running = inside || light > 0.004;
			if (running) {
				requestAnimationFrame(frame);
			}
		};
		listener.addEventListener("pointermove", (event) => {
			if (!inside) {
				inside = true;
				arrived = performance.now();
				const box = seam.getBoundingClientRect();
				left = box.left;
				if (!layer.isConnected) {
					const size = Math.max(200, box.height * 1.35);
					layer.style.setProperty("--glow", `${size}px`);
					layer.style.setProperty("--glow-image", `${box.height}px`);
					seam.prepend(layer);
				}
				layer.style.setProperty("--glow-width", `${box.width}px`);
				if (light < 0.05) {
					x = event.clientX - left;
				}
			}
			target = event.clientX - left;
			if (!running) {
				running = true;
				last = performance.now();
				requestAnimationFrame(frame);
			}
		});
		listener.addEventListener("pointerleave", () => {
			inside = false;
		});
	}
}

const contents = document.querySelector("starlight-toc nav");
if (contents) {
	const wide = matchMedia("(width >= 72rem)");
	const text = document.querySelector(".sl-markdown-content");
	const links = [...contents.querySelectorAll("a")];
	const marker = document.createElement("div");
	marker.className = "depth";
	contents.append(marker);
	let tops = [];
	let layers = [];
	let end = 1;

	// The rule's facts label its core.
	const label = facts && document.createComment("facts");
	facts?.after(label);
	const moveFacts = () => {
		if (!facts) {
			return;
		}
		if (wide.matches) {
			contents.closest("starlight-toc").before(facts);
			contents.style.setProperty("--core-room", `${facts.offsetHeight + 100}px`);
		} else {
			label.before(facts);
		}
	};
	moveFacts();
	wide.addEventListener("change", moveFacts);

	const measure = () => {
		const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
		tops = headings.map((heading, index) => (index === 0 || !heading ? 0 : heading.getBoundingClientRect().top + scrollY));
		end = text.getBoundingClientRect().bottom + scrollY;
		const lengths = tops.map((top, index) => Math.max(1, (tops[index + 1] ?? end) - top));
		for (const [index, link] of links.entries()) {
			link.style.setProperty("--length", String(Math.round(Math.sqrt(lengths[index]))));
			link.classList.add(`bed-${1 + ((index * 3) % 4)}`);
		}
		layers = links.map((link) => ({ height: link.offsetHeight, top: link.offsetTop }));
	};
	const place = () => {
		const bottom = document.documentElement.scrollHeight - innerHeight;
		const depth = bottom > 0 ? (scrollY / bottom) * end : 0;
		const index = Math.max(0, tops.findLastIndex((top) => top <= depth));
		const start = tops[index];
		const share = Math.min(1, (depth - start) / Math.max(1, (tops[index + 1] ?? end) - start));
		marker.style.transform = `translateY(${(layers[index].top + layers[index].height * share).toFixed(1)}px)`;
	};
	document.documentElement.setAttribute("data-core", "");
	const refresh = () => {
		measure();
		place();
	};
	refresh();
	addEventListener("scroll", place, { passive: true });
	new ResizeObserver(refresh).observe(text);
}

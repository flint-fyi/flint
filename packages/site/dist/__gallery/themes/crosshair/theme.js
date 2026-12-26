import { linkNeighbors, openExamples, refine, rule, underlineReports, writeMessages } from "../../kits/blueprint/kit.js";

refine(openExamples);
underlineReports().then(writeMessages);

linkNeighbors();

// The row of contents keeps the current one in view when it's longer than the page is wide.
const row = rule && document.querySelector(".right-sidebar-panel");
if (row) {
	new MutationObserver(() => {
		const current = row.querySelector('[aria-current="true"]');
		if (current && row.scrollWidth > row.clientWidth) {
			row.scrollTo({ behavior: globalThis.gallery.reduced ? "auto" : "smooth", left: current.offsetLeft - row.clientWidth / 3 });
		}
	}).observe(row, { attributeFilter: ["aria-current"], subtree: true });
}

// Changing a file marks everything that imports it, however far away.
const files = [...document.querySelectorAll(".x-files button")];
for (const [index, file] of files.entries()) {
	file.addEventListener("click", () => {
		const reached = new Set([index]);
		for (let size = 0; size !== reached.size; ) {
			size = reached.size;
			for (const [other, { dataset }] of files.entries()) {
				if (dataset.imports && dataset.imports.split(" ").some((entry) => reached.has(Number(entry)))) {
					reached.add(other);
				}
			}
		}
		for (const [other, button] of files.entries()) {
			button.dataset.state = other === index ? "changed" : reached.has(other) ? "dependent" : "cached";
			button.setAttribute("aria-pressed", String(other === index));
		}
	});
}

// The crosshair settles on the crossing nearest the pointer, once the pointer has stayed a moment.
const hero = document.querySelector("[data-cross]");
if (hero && matchMedia("(hover: hover) and (width >= 64rem)").matches) {
	const lines = hero.querySelector(".x-lines");
	const [upright, level, plus] = lines.children;
	let timer;
	let point;
	const place = () => {
		const box = hero.getBoundingClientRect();
		const column = box.width / 12;
		const rows = [0, 0.5, 1.5, 2.5, 3.5, 4.5, 5.25].map((row) => row * column);
		const y = rows.reduce((best, row) => (Math.abs(row - point.y + box.top) < Math.abs(best - point.y + box.top) ? row : best));
		const x = Math.round((point.x - box.left) / column) * column;
		upright.style.transform = `translateX(${x}px)`;
		level.style.transform = `translateY(${y}px)`;
		plus.style.transform = `translate(${x}px, ${y}px)`;
	};
	hero.addEventListener("pointermove", (event) => {
		point = { x: event.clientX, y: event.clientY };
		if (lines.dataset.on !== undefined) {
			place();
			return;
		}
		timer ??= setTimeout(() => {
			timer = undefined;
			for (const line of lines.children) {
				line.style.transition = "none";
			}
			place();
			lines.getBoundingClientRect();
			for (const line of lines.children) {
				line.style.transition = "";
			}
			lines.dataset.on = "";
		}, 260);
	});
	hero.addEventListener("pointerleave", () => {
		clearTimeout(timer);
		timer = undefined;
		delete lines.dataset.on;
	});
}

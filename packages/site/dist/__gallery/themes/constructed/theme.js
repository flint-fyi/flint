import { breakName, isRulePage, markVerdicts } from "/__gallery/kits/print/verdicts.mjs";

const root = document.documentElement;
const slope = Math.tan((12 * Math.PI) / 180);
const title = root.hasAttribute("data-has-hero") ? undefined : document.querySelector("main h1");
const playground = document.querySelector('[class*="_playground_"]');

try {
	const splits = markVerdicts();
	for (const split of splits) {
		for (const panel of split.querySelectorAll(":scope > [data-verdict]")) {
			const name = document.createElement("p");
			name.className = "side not-content";
			name.textContent = panel.dataset.verdict === "incorrect" ? "Incorrect" : "Correct";
			panel.prepend(name);
		}
		split.insertAdjacentHTML("beforeend", '<i class="slash" aria-hidden="true"></i>');
	}
	if (splits.length > 0) {
		// The slash keeps to 12 degrees until it would eat into the code, and then stands up straighter.
		const lean = (split, height) => {
			const slant = Math.min(84, height * slope);
			const over = 18;
			split.style.setProperty("--slant", `${slant}px`);
			split.style.setProperty("--over-by", `${over}px`);
			split.style.setProperty("--over", String((height + over * 2) / Math.max(1, height)));
		};
		const sizes = new ResizeObserver((entries) => {
			for (const { borderBoxSize, target } of entries) {
				lean(target, borderBoxSize[0].blockSize);
			}
		});
		for (const split of splits) {
			sizes.observe(split);
		}
	}

	if (isRulePage()) {
		breakName(title);
		const contents = document.querySelector(".right-sidebar-panel");
		if (contents && matchMedia("(width >= 72rem)").matches) {
			document.querySelector(".sl-markdown-content").prepend(contents);
		}
	}
} finally {
	root.setAttribute("data-ready-constructed", "");
}

if (title && !playground) {
	const frame = document.querySelector(".main-frame");
	const pointer = document.createElement("div");
	pointer.className = "pointer";
	pointer.setAttribute("aria-hidden", "true");
	frame.prepend(pointer);

	const cut = () => {
		const range = document.createRange();
		range.selectNodeContents(title);
		const lines = [...range.getClientRects()].filter(({ width }) => width > 0);
		const bounds = frame.getBoundingClientRect();
		const top = document.querySelector("header.header").offsetHeight + (innerWidth < 1152 ? 48 : 0);
		if (lines.length === 0) {
			return;
		}
		// Aim at the end of the first line, from a little way off.
		const first = lines[0];
		const right = Math.max(...lines.filter((line) => Math.abs(line.top - first.top) < 5).map((line) => line.right));
		const x = right - bounds.left + 18;
		const y = first.top - bounds.top + first.height * 0.45;
		const room = bounds.width - x;
		const height = y - top;
		if (height < 12) {
			return;
		}
		const reach = (degrees) => x + height / Math.tan((degrees * Math.PI) / 180);
		const [near, far] = room > 150 ? [reach(30), reach(12)] : [x - 18 - height * 0.9, x - 18 + height * 0.5];
		const tip = room > 150 ? [x, y] : [Math.min(x - 18, bounds.width - 40), first.top - bounds.top - 4];
		pointer.style.height = `${Math.ceil(y + 2)}px`;
		pointer.style.clipPath = `polygon(${near}px ${top}px, ${far}px ${top}px, ${tip[0]}px ${tip[1]}px)`;
	};
	cut();
	document.fonts.ready.then(cut);
	let width = innerWidth;
	addEventListener("resize", () => {
		if (innerWidth !== width) {
			width = innerWidth;
			cut();
		}
	});
}

// Resting on the poster slides its loose pieces along the slope they already lie on, each at its own rate, toward the pointer's side.
const hero = document.querySelector(".hero");
if (hero && !globalThis.gallery.reduced && matchMedia("(hover: hover)").matches) {
	const pieces = [
		[".wedge", 1],
		[".beam-gray", -0.6],
		[".beam-black", 1.6],
		[".disc", 0.22],
	].map(([selector, rate]) => ({ element: hero.querySelector(selector), rate }));
	let entered = 0;
	let last = 0;
	let now = 0;
	let speed = 0;
	let side;
	let frame = 0;
	const step = (time) => {
		const elapsed = Math.min(0.04, (time - last) / 1000);
		last = time;
		const stay = side === undefined ? 0 : (time - entered) / 1000 - 0.25;
		const goal = stay > 0 ? side * 90 * (1 - Math.exp(-stay / 2.4)) : 0;
		speed += ((goal - now) * 3.6 - speed * 3.8) * elapsed;
		now += speed * elapsed;
		for (const { element, rate } of pieces) {
			const along = now * rate;
			element.style.transform = `translateX(${along}px)`;
		}
		frame = side !== undefined || Math.abs(now) > 0.05 || Math.abs(speed) > 0.05 ? requestAnimationFrame(step) : 0;
	};
	hero.addEventListener("pointermove", (event) => {
		if (side === undefined) {
			entered = performance.now();
		}
		side = Math.max(-1, Math.min(1, (event.clientX / innerWidth) * 2 - 1));
		if (!frame) {
			last = performance.now();
			frame = requestAnimationFrame(step);
		}
	});
	hero.addEventListener("pointerleave", () => (side = undefined));
}

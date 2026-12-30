import { curtain, drawing, lingering, squiggle } from "/__gallery/kits/syntax/squiggle.mjs";

const root = document.documentElement;
const { reduced } = globalThis.gallery;

// The same hand at every size: larger type gets a slower, slightly thinner wave than plain scaling would give.
function shape(size) {
	return {
		amplitude: 0.092 * size ** 0.95,
		thickness: Math.max(1.6, 0.13 * size ** 0.85),
		wavelength: 0.72 * size ** 0.86,
	};
}

function mark(element, { drop = 0.02, flat = false } = {}) {
	element.classList.add("marked");
	const line = document.createElement("span");
	line.className = "mark-line";
	line.setAttribute("aria-hidden", "true");
	element.append(line);
	const draw = () => {
		const fontSize = Number.parseFloat(getComputedStyle(element).fontSize);
		const { offsetWidth: width } = element;
		const details = { ...shape(fontSize), width };
		const svg = flat
			? drawing({ ...details, d: `M${details.thickness / 2} 0H${width - details.thickness / 2}`, height: details.amplitude * 2 + details.thickness * 2 })
			: squiggle(details);
		line.style.marginTop = `${fontSize * drop - details.amplitude - details.thickness}px`;
		line.replaceChildren(svg);
		return { ...details, svg };
	};
	let width = innerWidth;
	const latest = { ...draw(), line };
	addEventListener("resize", () => {
		if (innerWidth !== width) {
			width = innerWidth;
			Object.assign(latest, draw());
		}
	});
	return latest;
}

function wrapText(element) {
	const wrapper = document.createElement("span");
	wrapper.append(...element.childNodes);
	element.append(wrapper);
	return wrapper;
}

function verdicts() {
	for (const tabs of document.querySelectorAll("starlight-tabs")) {
		const labels = [...tabs.querySelectorAll(':scope > .tablist-wrapper [role="tab"]')];
		if (labels.length !== 2 || !labels[0].textContent.includes("Incorrect") || !labels[1].textContent.includes("Correct")) {
			continue;
		}
		tabs.dataset.verdicts = "";
		for (const label of labels) {
			label.textContent = label.textContent.replace(/[❌✅]\s*/gu, "").trim();
		}
		mark(wrapText(labels[0]), { drop: 0.1 });
		mark(wrapText(labels[1]), { drop: 0.1, flat: true });
	}
}

// The headline's own mark goes on like a pen: slow to start, steady, and round at the tip all the way.
function pen({ amplitude, line, svg, thickness, wavelength, width }) {
	const height = amplitude * 2 + thickness * 2;
	const { frame, slide } = curtain(svg, "right", width);
	const tip = document.createElement("span");
	const inset = thickness / 2;
	const length = width - thickness;
	const bend = length / Math.max(2, Math.round(length / (wavelength / 2)));
	tip.style.cssText = `background:var(--squiggle);border-radius:50%;height:${thickness}px;left:0;position:absolute;top:${height / 2 - inset}px;width:${thickness}px`;
	frame.style.height = `${height}px`;
	line.replaceChildren(frame, tip);
	const timing = { delay: 450, duration: 2100, easing: "cubic-bezier(0.5, 0.05, 0.3, 1)", fill: "backwards" };
	slide(timing);
	const steps = 160;
	const path = Array.from({ length: steps + 1 }, (_, index) => {
		const x = (index / steps) * width;
		const along = Math.min(length, Math.max(0, x - inset));
		return `translate(${(x - inset).toFixed(2)}px, ${(-amplitude * Math.sin((Math.PI * along) / bend)).toFixed(2)}px)`;
	});
	tip.animate({ transform: path }, timing).finished.then(() => {
		tip.remove();
		line.replaceChildren(svg);
	});
	tip.animate({ opacity: [0, 1] }, { delay: 450, duration: 120, fill: "backwards" });
}

// Stay on the word and its mark settles, as if you'd fixed it. Leave and it comes back.
function calm(element) {
	let timer;
	element.addEventListener("pointerenter", () => {
		timer = setTimeout(() => element.classList.add("calm"), 260);
	});
	element.addEventListener("pointerleave", () => {
		clearTimeout(timer);
		element.classList.remove("calm");
	});
}

// The report on the homepage already has a squiggle, spelled with tildes. Draw it properly.
function reports() {
	for (const token of document.querySelectorAll('pre[data-language="ansi"] .code span')) {
		if (/^~{3,}$/.test(token.textContent.trim()) && token.offsetWidth) {
			token.style.setProperty("color", "transparent", "important");
			mark(token, { drop: -0.45 });
		}
	}
}

try {
	await document.fonts.load("20px 'Hedvig Letters Sans'");
	verdicts();
	for (const title of document.querySelectorAll(":root:not([data-has-hero]) main h1")) {
		title.innerHTML = title.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	const current = document.querySelector('#starlight__sidebar .top-level [aria-current="page"] span');
	if (current) {
		mark(current, { drop: 0.02 });
	}
	const flagged = document.querySelector(".flagged");
	if (flagged) {
		const details = mark(flagged, { drop: 0.045 });
		if (!reduced) {
			pen(details);
			calm(flagged);
		}
	}
	for (const title of document.querySelectorAll(".starlight-aside--danger > .starlight-aside__title, .starlight-aside--caution > .starlight-aside__title")) {
		mark(wrapText(title), { drop: 0.06 });
	}
} finally {
	root.setAttribute("data-ready-squiggle-only", "");
}
document.fonts.load("16px 'Red Hat Mono'").then(reports);

if (!reduced) {
	lingering({
		color: "var(--squiggle)",
		exclude: ".pagination-links, .flagged, .site-title, .social-icons, [role='tab'], .sl-anchor-link, .skip-link, [aria-current='page'], [class*='_playground_']",
		line({ link, size, width }) {
			const details = shape(size);
			const leading = link.getClientRects()[0].height;
			return { height: details.amplitude * 2 + details.thickness * 2, svg: squiggle({ ...details, width }), y: size * 0.02 - details.amplitude - details.thickness - Math.max(0, leading - size * 1.3) / 2 };
		},
		selector: "main a, #starlight__sidebar a, .right-sidebar a, .right-group a",
	});
}

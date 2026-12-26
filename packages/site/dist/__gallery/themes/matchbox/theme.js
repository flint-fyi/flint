import { grounds, inks, label, plugins } from "./labels.mjs";
import { breakName, isRulePage, markVerdicts } from "/__gallery/kits/print/verdicts.mjs";

const root = document.documentElement;
const { reduced } = globalThis.gallery;
const main = document.querySelector("main");
const pluginOf = (href) => /^\/rules\/([\w-]+)\//.exec(new URL(href, location.href).pathname)?.[1];

// Incorrect: burnt black, bent and thin. Correct: straight, with its head still on.
const sticks = {
	correct: `<svg class="stick" viewBox="0 0 40 40" aria-hidden="true"><path d="M12 36L26 12" stroke="var(--stick)" stroke-width="4.500"/><ellipse cx="28" cy="9" rx="5" ry="7.500" fill="${inks.red}" transform="rotate(30 28 9)"/></svg>`,
	incorrect: `<svg class="stick" viewBox="0 0 40 40" aria-hidden="true"><path d="M12 36L19 24" stroke="var(--stick)" stroke-width="4.500"/><path d="M18.500 25C22 18 21 13 27 10C31 8 33 11 31 13" fill="none" stroke="var(--burnt)" stroke-width="4" stroke-linecap="round"/><path d="M18.500 25C22 18 21 13 27 10C31 8 33 11 31 13" fill="none" stroke="var(--page)" stroke-width="1" stroke-linecap="round" stroke-dasharray="2 4"/></svg>`,
};

try {
	for (const tabs of markVerdicts()) {
		for (const tab of tabs.querySelectorAll('[role="tab"][data-verdict]')) {
			tab.insertAdjacentHTML("afterbegin", sticks[tab.dataset.verdict]);
		}
	}

	const title = main.querySelector("h1");
	if (isRulePage()) {
		const details = main.querySelector(".details");
		const link = details.querySelector('dd a[href^="/rules/"]');
		const id = link && pluginOf(link.href);
		const box = document.createElement("div");
		box.className = "box-top not-content";
		const face = document.createElement("div");
		face.className = "box-face";
		title.before(box);
		if (plugins[id]) {
			const picture = document.createElement("a");
			picture.href = link.getAttribute("href");
			picture.tabIndex = -1;
			picture.setAttribute("aria-hidden", "true");
			picture.innerHTML = label(id);
			box.append(picture);
		} else {
			box.style.gridTemplateColumns = "1fr";
		}
		const { length } = title.textContent.trim();
		box.style.setProperty("--name", `${(length > 19 ? 3.2 : Math.min(4.75, 53 / length)).toFixed(2)}rem`);
		breakName(title);
		for (const term of details.querySelectorAll(":scope > dt")) {
			const group = document.createElement("div");
			const value = term.nextElementSibling;
			term.before(group);
			group.append(term, value);
		}
		face.append(title, main.querySelector(".lede"), details);
		box.append(face);
	}

	for (const logo of main.querySelectorAll('[class*="_pluginCard_"] > svg, .plugin-top-main > svg')) {
		const link = logo.parentElement.querySelector('[class*="_name_"] a');
		const id = pluginOf(link ? link.href : location.href.replace(/.*\/pages/, ""));
		if (plugins[id]) {
			logo.insertAdjacentHTML("afterend", label(id));
			logo.remove();
		}
	}

	for (const link of document.querySelectorAll("#starlight__sidebar .top-level a")) {
		const plugin = plugins[pluginOf(link.href)];
		if (plugin && /^\/rules\/[\w-]+\/$/.test(new URL(link.href).pathname)) {
			link.insertAdjacentHTML("afterbegin", chip(plugin));
		}
	}
} finally {
	root.setAttribute("data-ready-matchbox", "");
}

// Too small for a picture, so just the label's margin, ground and main ink.
function chip({ ground, inside, m }) {
	return `<svg class="chip" viewBox="0 0 21 27" aria-hidden="true"><path fill="${inks.paper}" d="M0 0h21v27H0Z"/><path fill="${grounds[ground]}" d="M2 2h17v23H2Z"/><circle cx="10.500" cy="13.500" r="5" fill="${inside ?? m}"/></svg>`;
}

const footer = main.querySelector("footer");
if (footer && !document.querySelector('[class*="_playground_"]')) {
	const striker = document.createElement("div");
	striker.className = "striker";
	striker.setAttribute("aria-hidden", "true");
	footer.append(striker);
	if (!reduced) {
		strikeOn(striker);
	}
}

// Dragging along the striker scratches it and builds up heat. Enough heat lights a flame, which follows the pointer and then dies down.
function strikeOn(striker) {
	striker.innerHTML = `<canvas></canvas><svg class="striker-flame" viewBox="0 0 112 144"><path data-flame="3.100" fill="${inks.red}" d="M56 144C22 144 8 118 14 92C20 66 48 58 46 6C78 24 104 62 100 98C97 126 84 144 56 144Z"/><path data-flame="4.200" fill="${inks.yellow}" d="M56 144C34 144 24 126 30 106C36 88 54 80 52 48C74 64 86 88 82 110C79 132 72 144 56 144Z"/><path data-flame="5.600" fill="${inks.paper}" d="M56 144C44 144 38 132 42 120C46 110 56 104 56 90C68 100 72 112 70 124C68 138 64 144 56 144Z"/></svg>`;
	const canvas = striker.querySelector("canvas");
	const fire = striker.querySelector(".striker-flame");
	const tongues = [...fire.querySelectorAll("path")].map((path) => ({ path, rate: Number(path.dataset.flame) }));
	for (const { path } of tongues) {
		path.style.transformBox = "fill-box";
		path.style.transformOrigin = "50% 100%";
	}
	const scratches = [];
	const day = globalThis.gallery.mode === "light";
	let context;
	let bounds;
	let from;
	let heat = 0;
	let height = 0;
	let growth = 0;
	let at = 0;
	let aim = 0;
	let lean = 0;
	let last = 0;
	let frame = 0;

	const draw = (time) => {
		const elapsed = Math.min(0.04, (time - last) / 1000);
		last = time;
		heat = Math.max(0, heat - elapsed * 0.42);
		const wanted = Math.min(1, Math.max(0, heat - 0.45) / 0.55);
		growth += ((wanted - height) * 9 - growth * 6) * elapsed;
		height = Math.max(0, height + growth * elapsed);
		const before = at;
		at += (aim - at) * Math.min(1, elapsed * 7);
		lean += (Math.max(-26, Math.min(26, (before - at) / Math.max(elapsed, 0.001) / 22)) - lean) * Math.min(1, elapsed * 5);
		fire.style.opacity = Math.min(1, height * 5);
		fire.style.transform = `translateX(${at}px) rotate(${lean}deg) scale(${0.35 + height * 0.75}, ${height * 1.1})`;
		for (const { path, rate } of tongues) {
			const flicker = Math.sin((time / 1000) * rate) * 0.045;
			path.style.transform = `scale(${1 - flicker}, ${1 + flicker}) skewX(${Math.sin((time / 1000) * rate * 0.6) * 2.5}deg)`;
		}

		context.clearRect(0, 0, bounds.width, bounds.height);
		context.lineCap = "round";
		for (const scratch of scratches) {
			scratch.age += elapsed;
			context.globalAlpha = Math.max(0, 1 - scratch.age / 3.5) * 0.85;
			context.strokeStyle = scratch.age < 0.35 && scratch.fast ? inks[day ? "red" : "yellow"] : day ? "#7a3f4e" : "#f4a99b";
			context.lineWidth = scratch.fast ? 3 : 1.5;
			context.beginPath();
			context.moveTo(scratch.x, scratch.y);
			context.lineTo(scratch.toX, scratch.toY);
			context.stroke();
		}
		while (scratches.length > 0 && scratches[0].age > 3.5) {
			scratches.shift();
		}
		frame = heat > 0 || height > 0.004 || scratches.length > 0 ? requestAnimationFrame(draw) : 0;
		if (!frame) {
			fire.style.opacity = 0;
		}
	};
	const measure = () => {
		const { height: tall, left, top, width } = striker.getBoundingClientRect();
		const ratio = Math.min(1.5, devicePixelRatio);
		if (!bounds || bounds.width !== width) {
			canvas.width = width * ratio;
			canvas.height = tall * ratio;
			context = canvas.getContext("2d");
			context.scale(ratio, ratio);
		}
		bounds = { height: tall, left, top, width };
	};
	striker.addEventListener("pointermove", (event) => {
		if (!from) {
			measure();
			from = { time: event.timeStamp, x: event.clientX - bounds.left, y: event.clientY - bounds.top };
			if (height < 0.01) {
				at = from.x;
			}
			return;
		}
		const x = event.clientX - bounds.left;
		const y = event.clientY - bounds.top;
		const moved = Math.hypot(x - from.x, y - from.y);
		if (moved < 3) {
			return;
		}
		const speed = moved / Math.max(1, event.timeStamp - from.time);
		heat = Math.min(1.25, heat + (moved / 420) * Math.min(1.5, 0.35 + speed));
		scratches.push({ age: 0, fast: speed > 0.6, toX: x, toY: y, x: from.x, y: from.y });
		from = { time: event.timeStamp, x, y };
		if (height < 0.02) {
			at = x;
		}
		aim = x;
		if (!frame) {
			last = performance.now();
			frame = requestAnimationFrame(draw);
		}
	});
	striker.addEventListener("pointerleave", () => (from = undefined));
	addEventListener("scroll", () => (from = undefined), { passive: true });
}

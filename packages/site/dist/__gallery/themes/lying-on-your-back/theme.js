import { underlineReports } from "../../kits/wayfinding/kit.mjs";

const { mode, reduced } = globalThis.gallery;
const root = document.documentElement;
const night = mode === "dark";
const here = (name) => new URL(name, import.meta.url).href;
const loaded = new Promise((resolve) => (document.readyState === "complete" ? resolve() : addEventListener("load", resolve, { once: true })));
const picture = async (name) => {
	const image = new Image();
	image.alt = "";
	image.decoding = "async";
	image.src = here(name);
	await image.decode();
	return image;
};

/* Calls back with a position that eases toward its target, and rests when it gets there. */
function follow(count, seconds, draw) {
	const now = Array(count).fill(0);
	const target = Array(count).fill(0);
	let last;
	let request;
	const frame = (time) => {
		const passed = Math.min(0.05, (time - (last ?? time - 16)) / 1000);
		last = time;
		let moving = false;
		for (let index = 0; index < count; index += 1) {
			const speed = Array.isArray(seconds) ? seconds[index] : seconds;
			now[index] += (target[index] - now[index]) * (1 - Math.exp(-passed / speed));
			if (Math.abs(target[index] - now[index]) < 0.0008) {
				now[index] = target[index];
			} else {
				moving = true;
			}
		}
		draw(now);
		request = moving ? requestAnimationFrame(frame) : undefined;
		if (!moving) {
			last = undefined;
		}
	};
	return (values, jump = false) => {
		for (const [index, value] of values.entries()) {
			if (value !== undefined) {
				target[index] = value;
				if (jump) {
					now[index] = value;
				}
			}
		}
		request ??= requestAnimationFrame(frame);
	};
}
const pointer = (callback) => {
	if (!reduced && matchMedia("(hover: hover)").matches) {
		addEventListener("pointermove", ({ clientX, clientY }) => callback((clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1), { passive: true });
	}
};

/* The trees lean with the pointer, near ones more than far ones. They open out as you scroll, and close in again at the end. */
function trees() {
	const stage = document.querySelector(".s-stage");
	if (!stage) {
		return;
	}
	const last = document.querySelector(".k-gather");
	const all = [...stage.children].map((element) => {
		const [corner, layer] = element.dataset.tree.split("-");
		return { across: corner.endsWith("w") ? -1 : 1, down: corner.startsWith("n") ? -1 : 1, element, near: layer === "near" };
	});
	const top = () => stage.style.setProperty("--top", `${Math.max(0, document.querySelector(".k-home").getBoundingClientRect().top + scrollY)}px`);
	top();
	const move = follow(3, [0.9, 0.9, 0.16], ([x, y, away]) => {
		for (const { across, down, element, near } of all) {
			const reach = near ? 1.1 : 0.9;
			const lean = near ? 24 : 10;
			// Off its own corner, by its own size.
			element.style.transform = `translate3d(${(-x * lean).toFixed(2)}px, ${(-y * lean * 0.8).toFixed(2)}px, 0) translate(${(across * away * reach * 100).toFixed(2)}%, ${(down * away * reach * 62).toFixed(2)}%)`;
			element.style.visibility = away > 0.985 ? "hidden" : "visible";
		}
	});
	const narrow = matchMedia("(width < 72rem), (height < 40rem)");
	const look = (jump) => {
		const start = scrollY / (innerHeight * 0.45);
		const box = last.getBoundingClientRect();
		const end = Math.abs(box.top + box.height / 2 - innerHeight / 2) / (innerHeight * 0.62) - 0.12;
		const away = Math.min(1, Math.max(0, Math.min(start, end)));
		move([undefined, undefined, away * away * (3 - 2 * away)], jump || reduced);
		// Where there's only room for trees above the words, the lower ones wait for the end of the page.
		for (const { down, element } of all) {
			element.hidden = down > 0 && narrow.matches && start < end;
		}
	};
	addEventListener("scroll", () => look(), { passive: true });
	addEventListener("resize", () => {
		top();
		look();
	});
	look(true);
	pointer((x, y) => move([x, y]));
	for (const { element } of all) {
		picture(`${element.dataset.tree}-${night ? "night" : "day"}.avif`).then((image) => {
			element.append(image);
			image.getBoundingClientRect();
			image.dataset.in = "";
		}, () => {});
	}
}

/* The stars join up, or the clouds drift together. The picture without motion is the finished one. */
async function gather() {
	const figures = document.querySelector(".s-figures");
	if (!figures) {
		return;
	}
	if (night) {
		if (!reduced) {
			figures.dataset.wait = "";
			figures.getBoundingClientRect();
			requestAnimationFrame(() => requestAnimationFrame(() => delete figures.dataset.wait));
		}
		return;
	}
	const count = Number(figures.dataset.frames);
	const sky = figures.querySelector(".s-gather");
	const load = (index) => picture(`gather-${index}.avif`);
	if (reduced) {
		const image = await load(count - 1);
		image.dataset.last = "";
		sky.append(image);
		return;
	}
	const images = await Promise.all(Array.from({ length: count }, (_, index) => load(index)));
	const steps = 8;
	const wave = Array.from({ length: steps + 1 }, (_, step) => Math.sin((step / steps) * (Math.PI / 2)));
	const each = 1350;
	const first = 1800;
	for (const [index, image] of images.entries()) {
		const end = index === count - 1;
		sky.append(image);
		image.animate(end ? { opacity: wave } : { opacity: [...wave, ...wave.toReversed().slice(1)] }, { delay: index ? first + (index - 1) * each : first - each, duration: end ? each : each * 2, fill: "both" });
	}
}

/* A few clouds between the trees, that hardly move */
async function drift() {
	if (night || !document.querySelector(".k-hero") || innerWidth < 1100) {
		return;
	}
	const places = [
		[".k-hero", 0, 250, "calc(50% - 25rem)", "4.5rem", 26, 90],
		[".k-hero", 2, 210, "calc(50% + 12rem)", "9rem", -22, 110],
		[".s-try", 1, 330, "calc(50% - 45rem)", "17rem", 40, 120],
		[".s-try", 0, 300, "calc(50% + 28rem)", "31rem", -30, 100],
		[".k-sponsors", 2, 340, "calc(50% + 24rem)", "2rem", -36, 130],
	];
	for (const [parent, number, width, left, top, far, seconds] of places) {
		const image = await picture(`drift-${number}.avif`);
		image.className = "s-cloud";
		image.style.cssText = `width:${width}px;left:${left};top:${top}`;
		const section = document.querySelector(parent);
		section.style.position = "relative";
		section.prepend(image);
		image.animate({ opacity: [0, 1] }, { duration: 1400, easing: "ease-out" });
		if (!reduced) {
			image.animate({ transform: [`translateX(${-far}px)`, `translateX(${far}px)`] }, { direction: "alternate", duration: seconds * 1000, easing: "ease-in-out", iterations: Infinity });
		}
	}
}

/* Rest on any star or cloud in the field and it says which rule it is. */
async function field() {
	const spots = document.querySelector(".s-spots");
	if (!spots || !matchMedia("(hover: hover) and (width >= 75rem)").matches) {
		return;
	}
	const response = await fetch(here("field.json"));
	const { names, [night ? "night" : "day"]: places } = await response.json();
	const label = document.createElement("span");
	label.className = "s-name";
	spots.append(label);
	const written = [...document.querySelectorAll(".s-field li")];
	let timer;
	let found;
	const nearest = ({ clientX, clientY }) => {
		const box = spots.getBoundingClientRect();
		const scale = box.width / 1280;
		const [x, y] = [(clientX - box.left) / scale, (clientY - box.top) / scale];
		let best;
		let distance = 17;
		for (let index = 0; index < names.length; index += 1) {
			const away = Math.hypot(places[index * 2] - x, places[index * 2 + 1] - y);
			if (away < distance) {
				distance = away;
				best = index;
			}
		}
		return best;
	};
	const show = (index) => {
		const scale = spots.clientWidth / 1280;
		const [x, y] = [places[index * 2] * scale, places[index * 2 + 1] * scale];
		label.textContent = names[index];
		const width = label.offsetWidth;
		const left = Math.min(spots.clientWidth - width - 8, Math.max(8, x - width / 2));
		label.style.setProperty("--ring", `${x - left}px`);
		// Above its star, or below it where that would cover one of the rules written out in the sky.
		const above = y - label.offsetHeight - 17;
		const covers = written.some(({ offsetHeight, offsetLeft, offsetTop, offsetWidth }) => left < offsetLeft + offsetWidth && left + width > offsetLeft && above < offsetTop + offsetHeight && above + label.offsetHeight > offsetTop);
		label.toggleAttribute("data-below", covers);
		label.style.transform = `translate(${left}px, ${covers ? y + 17 : above}px)`;
		label.dataset.on = "";
	};
	const hide = () => delete label.dataset.on;
	spots.addEventListener("pointermove", (event) => {
		const index = nearest(event);
		if (index === found) {
			return;
		}
		found = index;
		spots.toggleAttribute("data-found", index !== undefined);
		clearTimeout(timer);
		hide();
		if (index !== undefined) {
			timer = setTimeout(show, 260, index);
		}
	});
	spots.addEventListener("pointerleave", () => {
		clearTimeout(timer);
		found = undefined;
		hide();
	});
	spots.addEventListener("click", (event) => {
		const index = nearest(event);
		if (index !== undefined) {
			location.href = `/rules/${names[index].toLowerCase()}/`;
		}
	});
}

/* Every other page has the treetops along the top. */
async function row() {
	const frame = document.querySelector(".main-frame");
	if (root.hasAttribute("data-has-hero") || !frame || !document.querySelector(".sl-markdown-content")) {
		return;
	}
	const band = document.createElement("div");
	band.className = "s-row";
	band.setAttribute("aria-hidden", "true");
	const tops = document.createElement("i");
	band.append(tops);
	frame.prepend(band);
	const lean = follow(1, 0.9, ([x]) => tops.style.setProperty("--lean", (-x * 14).toFixed(2)));
	pointer((x) => lean([x]));
}

/* A moon that fills as you read, and a phase of it for each section */
const lit = (share) => {
	const bulge = 2 * share - 1;
	return `M0-10A10 10 0 0 1 0 10A${Math.max(0.01, Math.abs(bulge) * 10).toFixed(2)} 10 0 0 ${bulge > 0 ? 1 : 0} 0-10Z`;
};
let moons = 0;
function moon(share, { seas = false } = {}) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	const id = `s-lit-${(moons += 1)}`;
	svg.setAttribute("viewBox", "-10.5 -10.5 21 21");
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("class", "s-moon");
	svg.innerHTML = `<circle class="s-disc" r="10"/><path class="s-lit" d="${lit(share)}"/>${
		seas ? `<clipPath id="${id}"><path class="s-lit" d="${lit(share)}"/></clipPath><g class="s-seas" clip-path="url(#${id})"><ellipse cx="-3.6" cy="-3.9" rx="2.9" ry="2.5"/><ellipse cx="1.9" cy="-3.7" rx="2" ry="1.7"/><ellipse cx="4.2" cy="-1.1" rx="2.2" ry="1.7" transform="rotate(32 4.2 -1.1)"/><ellipse cx="7.3" cy="-3.3" rx="1" ry="1.4"/><ellipse cx="6.4" cy="2.1" rx="1.2" ry="1.7"/><path d="M-8.6-1.6C-7.4-3.2-5-1.9-4.7.3S-3.1 3.4-4.3 4.8-8.1 3-8.6 1.4Z"/><ellipse cx="-1.4" cy="4.6" rx="1.8" ry="1.2"/></g>` : ""
	}`;
	return svg;
}
function phases() {
	const reading = [];
	const panel = document.querySelector(".right-sidebar-panel nav");
	if (panel) {
		const links = [...panel.querySelectorAll("a[href^='#']")];
		for (const [index, link] of links.entries()) {
			link.prepend(moon(links.length < 2 ? 1 : 0.12 + (0.88 * index) / (links.length - 1)));
		}
		const big = moon(0.05, { seas: true });
		big.classList.add("s-big-moon");
		panel.prepend(big);
		reading.push(big);
	}
	const bar = document.querySelector("mobile-starlight-toc summary");
	if (bar) {
		const small = moon(0.05);
		bar.append(small);
		reading.push(small);
	}
	if (!reading.length) {
		return;
	}
	const move = follow(1, 0.35, ([share]) => {
		for (const svg of reading) {
			for (const path of svg.querySelectorAll(".s-lit")) {
				path.setAttribute("d", lit(share));
			}
		}
	});
	const look = () => {
		const end = root.scrollHeight - innerHeight;
		move([end > 4 ? 0.06 + 0.94 * Math.min(1, scrollY / end) : 1], reduced);
	};
	look();
	addEventListener("scroll", look, { passive: true });
	addEventListener("resize", look);
}

trees();
gather().catch(() => {});
row();
phases();
underlineReports().catch(() => {});
loaded.then(() => Promise.allSettled([drift(), field()]));

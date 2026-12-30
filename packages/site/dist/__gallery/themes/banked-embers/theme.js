const { mode, reduced } = globalThis.gallery;
const root = document.documentElement;
const here = (name) => new URL(name, import.meta.url).href;

for (const tab of document.querySelectorAll('[role="tab"]')) {
	for (const node of tab.childNodes) {
		if (node instanceof Text) {
			node.data = node.data.replace(/[❌✅]\s*/u, "");
		}
	}
}

// A long name breaks between its words, not inside one.
const title = root.hasAttribute("data-has-sidebar") ? document.querySelector("main h1") : undefined;
if (title && title.childElementCount === 0) {
	title.innerHTML = title.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
}

if (!document.querySelector('[class*="_playground_"]')) {
	const bed = document.createElement("div");
	bed.className = "bed";
	bed.append(document.createElement("canvas"), document.createElement("span"));
	bed.lastChild.className = "coal";
	document.querySelector(".page").append(bed);
}
document.querySelector(".hero .bed img")?.classList.add("coal");

const loadImage = async (name) => {
	const image = new Image();
	image.src = here(name);
	await image.decode();
	return image;
};
const smooth = (value) => value * value * (3 - 2 * value);

// Slow, repeatable drifting between 0 and 1.
function drift(x, seconds) {
	return (
		0.5 +
		0.2 * Math.sin(x * 0.9 + seconds * 0.21) +
		0.18 * Math.sin(x * 1.7 - seconds * 0.16 + 1.3) +
		0.12 * Math.sin(x * 3.1 + seconds * 0.27 + 4)
	);
}

const pointer = { since: 0, x: -9999, y: -9999 };
addEventListener("pointermove", (event) => {
	if (event.pointerType !== "touch") {
		pointer.x = event.clientX;
		pointer.y = event.clientY;
	}
}, { passive: true });
root.addEventListener("pointerleave", () => {
	pointer.x = -9999;
	pointer.y = -9999;
});

class Bed {
	constructor(element, layers) {
		this.element = element;
		this.canvas = element.querySelector("canvas");
		this.context = this.canvas.getContext("2d");
		this.layers = layers;
		this.scratch = new OffscreenCanvas(1, 1);
		this.scratchContext = this.scratch.getContext("2d");
		this.mask = new OffscreenCanvas(1, 1);
		this.maskContext = this.mask.getContext("2d");
		this.visible = false;
		this.drawn = 0;
		this.resize();
	}

	resize() {
		const style = getComputedStyle(this.element);
		this.unit = this.element.clientHeight / 3.3;
		this.shift = Number(style.getPropertyValue("--shift")) || 0;
		this.width = this.element.clientWidth;
		this.height = this.element.clientHeight;
		const ratio = Math.min(devicePixelRatio, this.width > 1500 ? 1 : 1.5);
		for (const canvas of [this.canvas, this.scratch]) {
			canvas.width = Math.round(this.width * ratio);
			canvas.height = Math.round(this.height * ratio);
		}
		this.columns = Math.ceil(this.width / (this.unit * 0.5));
		this.rows = 6;
		this.mask.width = this.columns;
		this.mask.height = this.rows;
		this.pixels = this.maskContext.createImageData(this.columns, this.rows);
		this.warmth = new Float32Array(this.columns * this.rows);
		this.waited = new Float32Array(this.columns * this.rows);
		this.drawn = 0;
	}

	draw(seconds, elapsed) {
		const box = this.near ? this.element.getBoundingClientRect() : undefined;
		const reach = this.unit * 1.9;
		const heat = this.heat ??= new Float32Array(0);
		if (heat.length !== this.warmth.length) {
			this.heat = new Float32Array(this.warmth.length);
		}
		let busy = false;
		for (let row = 0; row < this.rows; row += 1) {
			for (let column = 0; column < this.columns; column += 1) {
				const index = row * this.columns + column;
				let target = 0;
				if (box) {
					const x = ((column + 0.5) / this.columns) * this.width + box.left - pointer.x;
					const y = Math.max(0, ((row + 0.5) / this.rows) * this.height + box.top - pointer.y) * 0.8 +
						Math.max(0, pointer.y - ((row + 0.5) / this.rows) * this.height - box.top);
					target = Math.exp(-(x * x + y * y) / (reach * reach));
				}
				// Coals take a moment to notice, warm over a few seconds, and lose it more slowly.
				this.waited[index] = target > 0.04 ? this.waited[index] + elapsed : 0;
				const goal = this.waited[index] > 0.3 ? target : 0;
				const pace = goal > this.warmth[index] ? 1.9 : 5.5;
				this.warmth[index] += (goal - this.warmth[index]) * (1 - Math.exp(-elapsed / pace));
				busy ||= this.warmth[index] > 0.01;
				const place = (((column + 0.5) / this.columns) * this.width - this.width / 2) / this.unit;
				const idle = mode === "dark" ? smooth(drift(place + row * 0.5, seconds)) * 0.42 : 0;
				this.heat[index] = Math.min(1, idle + this.warmth[index] * (mode === "dark" ? 1.05 : 0.85));
			}
		}
		this.busy = busy;

		const { canvas, context, scratch, scratchContext } = this;
		const ratio = canvas.width / this.width;
		const tile = 24 * this.unit * ratio;
		const start = canvas.width / 2 - tile / 2 + this.shift * this.unit * ratio;
		context.clearRect(0, 0, canvas.width, canvas.height);
		for (const { from, image, to } of this.layers) {
			for (let index = 0; index < this.heat.length; index += 1) {
				this.pixels.data[index * 4 + 3] = 255 * smooth(Math.min(1, Math.max(0, (this.heat[index] - from) / (to - from))));
			}
			this.maskContext.putImageData(this.pixels, 0, 0);
			scratchContext.globalCompositeOperation = "copy";
			scratchContext.imageSmoothingQuality = "high";
			scratchContext.drawImage(this.mask, 0, 0, scratch.width, scratch.height);
			scratchContext.globalCompositeOperation = "source-in";
			// The picture repeats, and source-in clears whatever a drawing misses, so it's one pattern.
			const pattern = (this.patterns ??= new Map()).get(image) ?? scratchContext.createPattern(image, "repeat-x");
			this.patterns.set(image, pattern);
			pattern.setTransform(new DOMMatrix([tile / image.width, 0, 0, canvas.height / image.height, start, 0]));
			scratchContext.fillStyle = pattern;
			scratchContext.fillRect(0, 0, scratch.width, scratch.height);
			context.drawImage(scratch, 0, 0);
		}
	}
}

// Thin smoke from the one lit coal, on a small canvas that CSS enlarges.
class Smoke {
	constructor(coal) {
		this.canvas = document.createElement("canvas");
		this.canvas.className = "smoke";
		this.canvas.width = 136;
		this.canvas.height = 208;
		this.context = this.canvas.getContext("2d");
		const size = 64;
		this.puff = new OffscreenCanvas(size, size);
		const puffContext = this.puff.getContext("2d");
		const gradient = puffContext.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
		for (const [stop, alpha] of [[0, 1], [0.35, 0.62], [0.7, 0.14], [1, 0]]) {
			gradient.addColorStop(stop, `rgb(104 124 141 / ${alpha})`);
		}
		puffContext.fillStyle = gradient;
		puffContext.fillRect(0, 0, size, size);
		this.coal = coal;
		coal.closest(".hero").append(this.canvas);
		this.place();
	}

	place() {
		const hero = this.canvas.parentElement.getBoundingClientRect();
		const coal = this.coal.getBoundingClientRect();
		this.canvas.style.left = `${coal.left + coal.width * 0.45 - hero.left - this.canvas.offsetWidth / 2}px`;
		this.canvas.style.top = `${coal.top + coal.height * 0.3 - hero.top - this.canvas.offsetHeight}px`;
	}

	draw(seconds) {
		const { canvas, context, puff } = this;
		const life = 17;
		const gap = 0.11;
		context.clearRect(0, 0, canvas.width, canvas.height);
		const first = Math.floor(seconds / gap);
		for (let index = 0; index < life / gap; index += 1) {
			const born = (first - index) * gap;
			const age = (seconds - born) / life;
			if (age >= 1 || age < 0) {
				continue;
			}
			// Puffs born together stay together, so they read as a ribbon that bends.
			const sway = age ** 1.3 * (17 * Math.sin(born * 0.55 + age * 5) + 9 * Math.sin(born * 1.23 + age * 9 + 2));
			const x = canvas.width / 2 + sway + age * 8;
			const y = canvas.height * (1 - 0.94 * age ** 0.82);
			const radius = 2 + age * 13;
			context.globalAlpha = 0.17 * Math.min(1, age * 9) * (1 - age) ** 1.4;
			context.drawImage(puff, x - radius, y - radius, radius * 2, radius * 2);
		}
	}
}

async function start() {
	const images = await Promise.all((mode === "dark" ? ["night-1.webp", "night-2.webp"] : ["day-1.webp"]).map(loadImage));
	const layers = mode === "dark"
		? [{ from: 0.05, image: images[0], to: 0.5 }, { from: 0.42, image: images[1], to: 1 }]
		: [{ from: 0.1, image: images[0], to: 0.85 }];
	const beds = [...document.querySelectorAll(".bed")].map((element) => new Bed(element, layers));
	const heroCoal = document.querySelector(".hero .coal");
	const smoke = mode === "light" && heroCoal ? new Smoke(heroCoal) : undefined;

	if (reduced) {
		const still = () => {
			for (const bed of beds) {
				bed.draw(9, 0);
			}
			smoke?.draw(40);
		};
		still();
		addEventListener("resize", () => {
			for (const bed of beds) {
				bed.resize();
			}
			smoke?.place();
			still();
		});
		return;
	}

	// Awake near the pointer, a few drawings a second otherwise, and nothing once nobody has moved for a while.
	const patience = 60_000;
	const coals = document.querySelectorAll(".coal");
	let frame;
	let timer;
	let last = performance.now();
	let moved = last;
	const tick = () => {
		frame = undefined;
		timer = undefined;
		const now = performance.now();
		const elapsed = Math.min(0.3, (now - last) / 1000);
		last = now;
		const seconds = now / 1000 + 40;
		const visible = beds.filter((bed) => bed.visible);
		let awake = false;
		for (const bed of visible) {
			const box = bed.element.getBoundingClientRect();
			bed.near = pointer.x > -9999 && pointer.y > box.top - bed.unit * 2.4 && pointer.y < box.bottom + 40;
			bed.owed = (bed.owed ?? 0) + elapsed;
			const active = bed.near || bed.busy;
			awake ||= active;
			if (active ? now - bed.drawn >= 30 : mode === "dark" || !bed.drawn) {
				bed.draw(seconds, bed.owed);
				bed.owed = 0;
				bed.drawn = now;
			}
		}
		if (mode === "dark") {
			for (const coal of coals) {
				coal.style.opacity = 0.5 + 0.28 * Math.sin(seconds * 0.26);
			}
		}
		const smoking = smoke?.canvas.offsetWidth > 0 && beds[0].visible;
		if (smoking) {
			smoke.draw(seconds);
		}
		if (visible.length === 0 || document.hidden) {
			return;
		}
		if (awake && now - moved < patience) {
			frame = requestAnimationFrame(tick);
		} else if ((mode === "dark" || smoking) && now - moved < patience) {
			timer = setTimeout(tick, smoking ? 60 : 200);
		}
	};
	const wake = () => {
		if (!frame && !timer && !document.hidden) {
			last = performance.now();
			frame = requestAnimationFrame(tick);
		}
	};
	for (const type of ["pointermove", "scroll", "keydown"]) {
		addEventListener(type, () => {
			moved = performance.now();
			wake();
		}, { passive: true });
	}
	const observer = new IntersectionObserver((entries) => {
		for (const entry of entries) {
			beds.find((bed) => bed.element === entry.target).visible = entry.isIntersecting;
		}
		wake();
	}, { rootMargin: "60px" });
	for (const bed of beds) {
		observer.observe(bed.element);
	}
	document.addEventListener("visibilitychange", wake);
	new ResizeObserver(() => {
		for (const bed of beds) {
			bed.resize();
		}
		smoke?.place();
		wake();
	}).observe(document.body);
}
if (document.readyState === "complete") {
	start();
} else {
	addEventListener("load", start, { once: true });
}

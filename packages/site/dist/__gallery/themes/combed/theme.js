import { addNap, smooth } from "./nap.js";

const root = document.documentElement;
const flame = "M89.2 38.3C89.2 11.5 67.7 5.3 67.7 5.3C67.7 5.3 67.7 27.1 51.8 38.3C29.5 53.9 16.1 66.1 18.2 90.1C20.5 116.8 42.4 136.5 69.4 136.3C96.2 136.1 117.9 116.6 119.8 90.1C121.8 63.5 104.8 50.7 104.8 50.7C104.8 50.7 96.3 66 89.2 64C80.5 61.4 89.2 52.4 89.2 38.3Z";
const heart = "M99 93.5C98.5 121.1 69.7 132.3 69.7 132.3C69.7 132.3 39 120.2 39 93.5C39 86.1 43.5 81.6 50 80.5C58.2 79.1 69.7 87.7 69.7 87.7C69.7 87.7 80.7 79.5 88.4 80.5C94.9 81.2 99.1 87 99 93.5Z";

const addCanvas = (host, className) => {
	const canvas = document.createElement("canvas");
	canvas.className = `nap ${className}`;
	canvas.setAttribute("aria-hidden", "true");
	host.prepend(canvas);
	return canvas;
};

const title = document.querySelector(".main-pane h1:not(.flint-display)");
if (title && title.children.length === 0 && !/\s/.test(title.textContent)) {
	title.innerHTML = title.textContent.replace(/[&<]/g, "").replace(/(?<=[a-z])(?=[A-Z])/g, "<wbr>");
}

const makers = [];

// Strokes keep away from words: none beside them, then gradually more.
const around = (canvas, elements, from, to) => {
	const bounds = canvas.getBoundingClientRect();
	const range = document.createRange();
	const lines = elements.flatMap((element) => {
		range.selectNodeContents(element);
		return element.matches("h1, h2, p") ? [...range.getClientRects()] : [element.getBoundingClientRect()];
	});
	const boxes = lines.map((box) => {
		return { bottom: box.bottom - bounds.top, left: box.left - bounds.left, right: box.right - bounds.left, top: box.top - bounds.top };
	});
	return (x, y) => {
		let nearest = Infinity;
		for (const { bottom, left, right, top } of boxes) {
			nearest = Math.min(nearest, Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom) * 1.35));
		}
		return smooth(from, to, nearest);
	};
};

const hero = document.querySelector(".hero");
if (hero) {
	const canvas = addCanvas(hero, "nap-hero");
	const mark = hero.querySelector(".mark");
	makers.push([canvas, () => {
		const clear = around(canvas, [...hero.querySelectorAll("h1, .tagline, .install-command, .actions a")], 14, Math.min(210, innerWidth / 6));
		const bounds = canvas.getBoundingClientRect();
		const box = mark.getBoundingClientRect();
		const scale = box.height / 168;
		const left = box.left - bounds.left + (box.width - 137 * scale) / 2;
		const top = box.top - bounds.top;
		const nearMark = around(canvas, [mark.querySelector("img")], 6, 90);
		const pen = document.createElement("canvas").getContext("2d");
		const flamePath = new Path2D(flame);
		const heartPath = new Path2D(heart);
		const paint = (x, y) => {
			const markX = (x - left) / scale;
			const markY = (y - top) / scale;
			if (markX < 0 || markX > 137 || markY < 0 || markY > 170) {
				return;
			}
			if (pen.isPointInPath(heartPath, markX, markY)) {
				return { angle: -1.2, hue: 2, length: 13, mess: 0.02 };
			}
			if (pen.isPointInPath(flamePath, markX, markY)) {
				// Every hair in the flame leans in toward its tip.
				return { angle: Math.atan2(-40 - markY, 70 - markX), hue: 1, length: 14, mess: 0.03 };
			}
			if (markX > 8 && markX < 129 && Math.abs(markY - 145 - Math.abs(((markX - 14) % 43.6) - 21.8) * 0.78) < 7) {
				return { angle: (markX - 14) % 43.6 < 21.8 ? -0.66 : 0.66, hue: 0, length: 14, mess: 0.02 };
			}
		};
		const edge = (y) => smooth(-6, 16, y) * smooth(canvas.clientHeight, canvas.clientHeight - 80, y);
		return { density: (x, y) => (paint(x, y) ? 1 : Math.min(clear(x, y), nearMark(x, y)) * edge(y)), paint, spacing: 7.5 };
	}]);
}

// On the way down the homepage, each parting is tidier than the last.
const sections = [...document.querySelectorAll(".pack, .trail-map")];
for (const [index, section] of sections.entries()) {
	const canvas = addCanvas(section, "nap-parting");
	makers.push([canvas, () => ({
		density: (x, y) => 0.95 * smooth(0, 14, y) * smooth(canvas.clientHeight, canvas.clientHeight - 14, y),
		dim: [0, 0.6][index],
		mess: () => [0.75, 0.3][index],
		seed: 40 + index,
	})]);
}

const gather = document.querySelector(".gather");
if (gather) {
	const canvas = addCanvas(gather, "nap-gather");
	makers.push([canvas, () => {
		const clear = around(canvas, [...gather.querySelectorAll("img, h2, p, .actions a")], 16, Math.min(200, innerWidth / 6));
		return {
			density: (x, y) => clear(x, y) * smooth(0, 70, y) * smooth(canvas.clientHeight, canvas.clientHeight - 70, y),
			dim: 0.8,
			mess: () => 0.18,
			seed: 50,
		};
	}]);
}

if (!hero) {
	const band = addCanvas(document.querySelector("header.header"), "nap-band");
	makers.push([band, () => ({ density: (x, y) => smooth(band.clientHeight + 4, band.clientHeight * 0.3, y), seed: 60, spacing: 7.5, length: 14, weight: 1.9 })]);
}
const main = document.querySelector("main");
if (main && !document.querySelector("[class*=_playground_]")) {
	const canvas = document.createElement("canvas");
	canvas.className = "nap nap-footer";
	canvas.setAttribute("aria-hidden", "true");
	main.append(canvas);
	makers.push([canvas, () => ({
		density: (x, y) => {
			const fade = Math.min(110, canvas.clientWidth / 7);
			const side = hero ? 1 : smooth(0, fade, x) * smooth(canvas.clientWidth, canvas.clientWidth - fade, x);
			return side * smooth(0, canvas.clientHeight * 0.75, y);
		},
		dim: hero ? 0.8 : 0.3,
		mess: (x) => (hero ? 0.03 : 1 - smooth(0, canvas.clientWidth, x)),
		seed: 70,
	})]);
}

// Incorrect is headed by a messy strip and Correct by a combed one.
const strips = [];
for (const tabs of document.querySelectorAll(".sl-markdown-content starlight-tabs")) {
	for (const tab of tabs.querySelectorAll("[role=tab]")) {
		const [, kind] = /^\s*([❌✅])/u.exec(tab.textContent) ?? [];
		if (!kind) {
			continue;
		}
		tab.innerHTML = tab.innerHTML.replace(/[❌✅]\s*/u, "");
		tabs.classList.add("napped");
		strips.push([addCanvas(tab, "nap-strip"), kind === "❌" ? 1 : 0]);
	}
}

let undo = [];
const build = () => {
	for (const remove of undo) {
		remove();
	}
	undo = [];
	const settings = makers.map(([canvas, make]) => [canvas, make()]);
	for (const [canvas, setting] of settings) {
		undo.push(addNap(canvas, setting));
	}
	root.dataset.napped = "";
};
const strip = new IntersectionObserver(
	(entries) => {
		for (const { isIntersecting, target } of entries) {
			if (isIntersecting) {
				strip.unobserve(target);
				addNap(target, { density: () => 1, dim: target.mess ? 0 : 1.1, length: 13, mess: () => target.mess, seed: 80 + target.order, spacing: 6.5, weight: 1.8 });
			}
		}
	},
	{ rootMargin: "300px" },
);

await document.fonts.ready;
build();
for (const [index, [canvas, mess]] of strips.entries()) {
	canvas.mess = mess;
	canvas.order = index;
	strip.observe(canvas);
}
let width = innerWidth;
let later;
addEventListener("resize", () => {
	if (innerWidth !== width) {
		width = innerWidth;
		clearTimeout(later);
		later = setTimeout(build, 200);
	}
});

// The contents' little tufts lie down straight once you've read past them.
const links = [...document.querySelectorAll("starlight-toc a")];
if (links.length > 0) {
	const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
	let tops = [];
	const mark = () => {
		const bottom = root.scrollHeight - innerHeight;
		const line = scrollY >= bottom - 4 ? Infinity : scrollY + 180;
		for (const [index, link] of links.entries()) {
			link.classList.toggle("read", scrollY > 60 && tops[index] < line);
		}
	};
	new ResizeObserver(() => {
		tops = headings.map((heading) => (heading ? heading.getBoundingClientRect().top + scrollY : 0));
		mark();
	}).observe(document.querySelector(".sl-markdown-content"));
	addEventListener("scroll", mark, { passive: true });
}

// Lint Trap's pictures: felt, the flame cut out of it, and the fluff that settles on it.
import { lattice, pixels, random } from "./noise.js";

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (from, to, share) => from.map((value, index) => value + (to[index] - value) * share);
const css = (color, alpha = 1) => `rgb(${color.map(Math.round).join(" ")} / ${alpha})`;

const looks = {
	dark: {
		colors: [[122, 160, 214], [226, 184, 120], [208, 118, 150]],
		deep: [58, 60, 68],
		felt: [58, 59, 64],
		high: [226, 228, 234],
		middle: [142, 145, 155],
		shadow: 0.5,
	},
	light: {
		colors: [[92, 128, 188], [206, 150, 70], [204, 84, 128]],
		deep: [148, 152, 164],
		felt: [217, 218, 222],
		high: [250, 251, 253],
		middle: [193, 197, 206],
		shadow: 0.3,
	},
};

// Pressed fibers going every way, drawn past the edges so that the tile repeats.
function felt([red, green, blue], strength, seed, size = 512) {
	const canvas = new OffscreenCanvas(size, size);
	const context = canvas.getContext("2d");
	context.fillStyle = css([red, green, blue]);
	context.fillRect(0, 0, size, size);
	const next = random(seed);
	context.lineCap = "round";
	for (let index = 0; index < 11000; index += 1) {
		const lift = (next() - 0.5) * 2 * strength;
		context.strokeStyle = css([red + lift, green + lift, blue + lift * 1.05], 0.34);
		context.lineWidth = 0.7 + next() * 0.9;
		let x = next() * size;
		let y = next() * size;
		let angle = next() * Math.PI * 2;
		const bend = (next() - 0.5) * 0.35;
		const points = [[x, y]];
		for (let step = 0; step < 7; step += 1) {
			angle += bend + (next() - 0.5) * 0.3;
			x += Math.cos(angle) * 4;
			y += Math.sin(angle) * 4;
			points.push([x, y]);
		}
		for (const [across, down] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
			if (points.some(([px, py]) => px + across > -3 && px + across < size + 3 && py + down > -3 && py + down < size + 3)) {
				context.beginPath();
				points.forEach(([px, py], place) => context[place ? "lineTo" : "moveTo"](px + across, py + down));
				context.stroke();
			}
		}
	}
	return canvas;
}

function fiber(context, next, x, y, { color, curl, length, step = 3.2, alpha, width }) {
	let angle = next() * Math.PI * 2;
	let turn = (next() - 0.5) * curl;
	context.strokeStyle = css(color, alpha);
	context.lineWidth = width;
	context.beginPath();
	context.moveTo(x, y);
	for (let index = 0; index < length; index += 1) {
		turn = clamp(turn + (next() - 0.5) * curl * 0.5, -curl, curl);
		angle += turn;
		x += Math.cos(angle) * step;
		y += Math.sin(angle) * step;
		context.lineTo(x, y);
	}
	context.stroke();
}

// A clump is built up from the felt: dark, packed fibers first, then looser and lighter ones that catch the light.
function clump(mode, seed, { height = 340, lobes, width = 340 }) {
	const look = looks[mode];
	const next = random(seed);
	const rough = lattice(seed + 1, 400, 7);
	const fine = lattice(seed + 2, 400, 19);
	const depth = (x, y) => {
		let sum = 0;
		for (const [cx, cy, radius, weight = 1] of lobes) {
			const away = Math.hypot(x - cx * width, y - cy * height) / (radius * width);
			sum = Math.max(sum, weight * Math.sqrt(Math.max(0, 1 - away * away))) + sum * 0.06;
		}
		return sum * (0.3 + 0.95 * rough(x, y) + 0.34 * fine(x, y)) - 0.07;
	};
	const canvas = new OffscreenCanvas(width, height);
	const context = canvas.getContext("2d");
	context.lineCap = "round";
	context.lineJoin = "round";
	const layers = 13;
	for (let layer = 0; layer < layers; layer += 1) {
		const level = layer / layers;
		// What's already there falls into the shade of what comes on top of it.
		if (layer > 2) {
			const under = new OffscreenCanvas(width, height);
			under.getContext("2d").drawImage(canvas, 0, 0);
			context.save();
			context.globalCompositeOperation = "source-atop";
			context.fillStyle = css(look.deep, 0.085);
			context.fillRect(0, 0, width, height);
			context.restore();
		}
		const count = 760 - layer * 26;
		for (let index = 0, tries = 0; index < count && tries < 24000; tries += 1) {
			const x = next() * width;
			const y = next() * height;
			const here = depth(x, y);
			if (here < level * 0.92 + 0.03) {
				continue;
			}
			index += 1;
			const slope = [depth(x + 5, y) - depth(x - 5, y), depth(x, y + 5) - depth(x, y - 5)];
			const lit = clamp(0.44 + (slope[0] * 0.62 + slope[1] * 0.9) * 2.1 + (level - 0.45) * 0.62 + (next() - 0.5) * 0.42);
			const tone = lit < 0.5 ? mix(look.deep, look.middle, lit * 2) : mix(look.middle, look.high, lit * 2 - 1);
			const odd = next();
			const color = odd < 0.034 ? mix(look.colors[Math.floor(next() * 3)], tone, 0.12) : tone;
			fiber(context, next, x, y, { alpha: 0.34 + 0.3 * next(), color, curl: 0.34 + next() * 0.62, length: 7 + Math.floor(next() * (layer < 3 ? 9 : 15)), width: 0.75 + next() * 0.85 });
		}
	}
	// Under it all, a haze of the finest fibers, so the edge is soft without being blurred.
	context.globalCompositeOperation = "destination-over";
	for (let index = 0, tries = 0; index < 900 && tries < 20000; tries += 1) {
		const x = next() * width;
		const y = next() * height;
		if (depth(x, y) < -0.01 || depth(x, y) > 0.55) {
			continue;
		}
		index += 1;
		fiber(context, next, x, y, { alpha: 0.2, color: mix(look.middle, look.high, next() * 0.7), curl: 0.6, length: 9 + Math.floor(next() * 8), width: 0.7 });
	}
	const result = new OffscreenCanvas(width, height);
	const final = result.getContext("2d");
	final.save();
	final.filter = "blur(9px) brightness(0)";
	final.globalAlpha = look.shadow;
	final.drawImage(canvas, 5, 9);
	final.restore();
	final.drawImage(canvas, 0, 0);
	return result;
}

const flamePath = "M89.2 38.3C89.2 11.5 67.7 5.3 67.7 5.3C67.7 5.3 67.7 27.1 51.8 38.3C29.5 53.9 16.1 66.1 18.2 90.1C20.5 116.8 42.4 136.5 69.4 136.3C96.2 136.1 117.9 116.6 119.8 90.1C121.8 63.5 104.8 50.7 104.8 50.7C104.8 50.7 96.3 66 89.2 64C80.5 61.4 89.2 52.4 89.2 38.3Z";
const innerPath = "M80 60C80 44 71 36 71 36C70 48 63 55 53 62C40 71 31 78 32 94C33 111 49 124.500 69.500 124.300C90 124 105.500 111 106 93C106.400 82 102 74 99 70C94 77 88 79 83.500 76.500C78.500 73.500 80 67 80 60Z";

// A piece cut from a thick sheet of felt: soft at the edge, lit from the top left, lying on what's under it.
function piece(context, d, transform, color, { mode, seed, shadow, thick = 7 }) {
	const { height, width } = context.canvas;
	const shape = new Path2D();
	shape.addPath(new Path2D(d), transform);
	const element = document.createElementNS("http://www.w3.org/2000/svg", "path");
	element.setAttribute("d", d);
	const total = element.getTotalLength();
	const next = random(seed);

	const body = new OffscreenCanvas(width, height);
	const draw = body.getContext("2d");
	draw.lineCap = "round";
	draw.fillStyle = draw.createPattern(felt(color, 30, seed), "repeat");
	draw.fill(shape);
	for (let index = 0; index < 5200; index += 1) {
		const point = transform.transformPoint(element.getPointAtLength(next() * total));
		const spread = (next() + next() - 1) * 7;
		const lift = (next() - 0.5) * 46;
		fiber(draw, next, point.x + spread, point.y + (next() - 0.5) * 9, { alpha: 0.42, color: color.map((value) => clamp(value + lift, 0, 255)), curl: 0.5, length: 4 + Math.floor(next() * 5), step: 2.6, width: 0.8 + next() * 0.8 });
	}
	// The cut edge turns away from the light on one side and toward it on the other.
	for (const [offset, tint, alpha] of [[thick, "255 255 255", mode === "dark" ? 0.2 : 0.9], [-thick, "20 21 30", mode === "dark" ? 0.5 : 0.24]]) {
		const rim = new OffscreenCanvas(width, height);
		const edge = rim.getContext("2d");
		edge.drawImage(body, 0, 0);
		edge.globalCompositeOperation = "source-in";
		edge.fillStyle = `rgb(${tint})`;
		edge.fillRect(0, 0, width, height);
		edge.globalCompositeOperation = "destination-out";
		edge.filter = `blur(${thick * 0.8}px)`;
		edge.drawImage(body, offset, offset);
		draw.globalCompositeOperation = "source-atop";
		draw.globalAlpha = alpha;
		draw.drawImage(rim, 0, 0);
		draw.globalAlpha = 1;
	}
	for (const [blur, drop, alpha] of [[26, 22, shadow * 0.6], [6, 6, shadow]]) {
		context.save();
		context.filter = `blur(${blur}px) brightness(0)`;
		context.globalAlpha = alpha;
		context.drawImage(body, drop * 0.6, drop);
		context.restore();
	}
	context.drawImage(body, 0, 0);
}

function flame(mode) {
	const canvas = new OffscreenCanvas(780, 980);
	const context = canvas.getContext("2d");
	const place = new DOMMatrix().translate(-68, 8).scale(6.55);
	const [outer, inner, shadow] = mode === "dark" ? [[112, 114, 123], [150, 152, 161], 0.45] : [[247, 247, 249], [226, 227, 232], 0.2];
	piece(context, flamePath, place, outer, { mode, seed: 21, shadow, thick: 9 });
	piece(context, innerPath, place, inner, { mode, seed: 22, shadow: shadow * 0.8, thick: 7 });
	return canvas;
}

const shapes = [
	{ height: 300, width: 360, lobes: [[0.36, 0.42, 0.2], [0.55, 0.5, 0.21, 0.9], [0.46, 0.6, 0.18, 0.8], [0.7, 0.58, 0.14, 0.6], [0.24, 0.56, 0.11, 0.55]] },
	{ height: 230, width: 380, lobes: [[0.24, 0.55, 0.12, 0.7], [0.42, 0.46, 0.16], [0.6, 0.52, 0.15, 0.85], [0.77, 0.56, 0.1, 0.55]] },
	{ height: 320, width: 320, lobes: [[0.36, 0.33, 0.17, 0.8], [0.48, 0.5, 0.21], [0.64, 0.64, 0.16, 0.75], [0.38, 0.62, 0.12, 0.55]] },
	{ height: 200, width: 250, lobes: [[0.38, 0.46, 0.2], [0.58, 0.53, 0.18, 0.8], [0.72, 0.5, 0.1, 0.5]] },
	{ height: 170, width: 210, lobes: [[0.44, 0.42, 0.17], [0.58, 0.49, 0.125, 0.75]] },
];

const fluff = (mode) => Object.fromEntries(shapes.map((shape, index) => [`fluff-${index + 1}-${mode}`, { alpha: 92, draw: () => clump(mode, 90 + index * 7, shape), quality: 62 }]));

export const pictures = {
	...fluff("dark"),
	...fluff("light"),
	"flame-dark": { alpha: 90, draw: () => flame("dark"), quality: 70 },
	"flame-light": { alpha: 90, draw: () => flame("light"), quality: 70 },
	"felt-dark": { draw: () => felt([58, 59, 64], 17, 5), quality: 90 },
	"felt-light": { draw: () => felt([217, 218, 222], 17, 5), quality: 90 },
	"felt-dark-2": { draw: () => felt([74, 75, 81], 17, 6), quality: 90 },
	"felt-light-2": { draw: () => felt([236, 237, 240], 17, 6), quality: 90 },
};

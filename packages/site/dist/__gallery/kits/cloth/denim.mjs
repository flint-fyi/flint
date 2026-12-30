// Draws Selvedge's cloth, its woven edge and its pocket. render.py saves what this makes.
const only = new URLSearchParams(location.search).get("only");
const images = {};
const wanted = (name) => !only || name.startsWith(only);

function randomFrom(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}
const makeCanvas = (width, height) => Object.assign(document.createElement("canvas"), { height, width });
const mix = (a, b, amount) => a + (b - a) * amount;
const clamp = (value) => Math.min(1, Math.max(0, value));

// Height of the cloth at each pixel, from -1 to 1. Three warps over one weft, with streaky yarns. Tiles when the size divides by 4 yarns.
function weave(width, height, yarn, seed) {
	const random = randomFrom(seed);
	const columns = Math.ceil(width / yarn);
	const streaks = Array.from({ length: columns }, () => ({
		level: (random() + random() - 1) * 0.5,
		waves: [1, 2, 3, 5].map((cycles) => ({ cycles, phase: random() * 6.28, size: random() * 0.16 })),
	}));
	const cloth = new Float32Array(width * height);
	const weft = new Uint8Array(width * height);
	for (let y = 0; y < height; y += 1) {
		const row = Math.floor(y / yarn);
		for (let x = 0; x < width; x += 1) {
			const column = Math.floor(x / yarn);
			const streak = streaks[column];
			let value = streak.level;
			for (const { cycles, phase, size } of streak.waves) {
				value += Math.sin((y / height) * 6.28318 * cycles + phase) * size;
			}
			const isWeft = (((column - row) % 4) + 4) % 4 === 0;
			const across = ((isWeft ? y : x) % yarn) / yarn;
			value += isWeft ? 0.75 : -0.12;
			value += Math.sin(across * Math.PI) * 0.4 - 0.3 + (random() - 0.5) * 0.24;
			cloth[y * width + x] = Math.max(-1, Math.min(1, value));
			weft[y * width + x] = isWeft ? 1 : 0;
		}
	}
	return { cloth, weft };
}

function overlay(name, strength, quality) {
	const size = 240;
	const canvas = makeCanvas(size, size);
	const context = canvas.getContext("2d");
	const data = context.createImageData(size, size);
	const { cloth } = weave(size, size, 3, 7);
	for (const [index, value] of cloth.entries()) {
		data.data.set(value > 0 ? [235, 243, 255, value * strength * 255] : [6, 12, 34, -value * strength * 255], index * 4);
	}
	context.putImageData(data, 0, 0);
	images[name] = [canvas.toDataURL(), quality, 25];
}
if (wanted("twill")) {
	overlay("twill", 0.34, 70);
	overlay("twill-soft", 0.085, 60);
	overlay("twill-light", 0.2, 60);
	overlay("twill-light-soft", 0.05, 60);
}

// The selvedge: fine weft lines, and teeth where it meets the denim. It's white by day, and dyed darker than the cloth at night.
if (wanted("edge")) {
	for (const [name, color] of [["edge", "#fff"], ["edge-dark", "#0c1329"]]) {
		const width = 24;
		const height = 480;
		const canvas = makeCanvas(width, height);
		const context = canvas.getContext("2d");
		const random = randomFrom(3);
		for (let y = 0; y < height; y += 4) {
			const long = (y / 4) % 2 === 0;
			context.fillStyle = color;
			context.globalAlpha = 1;
			context.beginPath();
			context.roundRect(-4, y, 4 + (long ? 13 : 6) + random() * 6, 3.4, 1.6);
			context.fill();
			context.globalAlpha = 0.45;
			context.fillRect(0, y, long ? 5 : 3, 4);
		}
		images[name] = [canvas.toDataURL(), 90];
	}
}

const scale = 2;
const pocketWidth = 460;
const pocketHeight = 540;
const outline = new Path2D("M14 10H446Q450 10 450 16L436 430Q435 444 424 450L240 527Q230 531 220 527L36 450Q25 444 24 430L10 16Q10 10 14 10Z");
const inset = new Path2D("M24 58H436L426 424Q425 436 415 441L238 514Q230 517 222 514L45 441Q35 436 34 424Z");
const flame = new Path2D("M236 128C244 168 312 206 312 284C312 336 276 368 230 368C184 368 148 336 148 286C148 250 172 226 180 194C196 204 206 218 210 236C228 210 240 172 236 128Z");
const heart = new Path2D("M230 352C178 316 184 264 212 264C224 264 230 274 230 282C230 274 236 264 248 264C276 264 282 316 230 352Z");

function maskOf(path, blur = 0) {
	const canvas = makeCanvas(pocketWidth * scale, pocketHeight * scale);
	const context = canvas.getContext("2d");
	context.filter = blur ? `blur(${blur * scale}px)` : "none";
	context.scale(scale, scale);
	context.fill(path);
	return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

function thread(context, x1, y1, x2, y2, width, [dark, base, light]) {
	const length = Math.hypot(x2 - x1, y2 - y1);
	const [sideX, sideY] = [(-(y2 - y1) / length) * width * 0.2, ((x2 - x1) / length) * width * 0.2];
	for (const [color, size, shift] of [[dark, 1, 0], [base, 0.78, -0.5], [light, 0.24, -1.5]]) {
		context.strokeStyle = color;
		context.lineWidth = width * size;
		context.beginPath();
		context.moveTo(x1 + sideX * shift, y1 + sideY * shift);
		context.lineTo(x2 + sideX * shift, y2 + sideY * shift);
		context.stroke();
	}
}

function satin(context, path, angle, width, colors, seed, stitch = 34) {
	const random = randomFrom(seed);
	context.save();
	context.clip(path);
	context.lineCap = "round";
	context.translate(230, 270);
	context.rotate(angle);
	for (let y = -330; y < 330; y += width * 0.86) {
		let x = -330 - random() * stitch;
		while (x < 330) {
			const length = stitch * (0.8 + random() * 0.4);
			thread(context, x, y, x + length - width * 0.5, y + (random() - 0.5) * 0.8, width, colors);
			x += length;
		}
	}
	context.restore();
}

function sewAlong(context, points, colors, width, length, gap) {
	context.lineCap = "round";
	context.shadowColor = "rgb(4 10 30 / 0.55)";
	context.shadowBlur = 3;
	context.shadowOffsetY = 2.4;
	let travelled = 0;
	let start = points[0];
	let drawing = true;
	for (let index = 1; index < points.length; index += 1) {
		const point = points[index];
		travelled += Math.hypot(point[0] - points[index - 1][0], point[1] - points[index - 1][1]);
		if (travelled >= (drawing ? length : gap)) {
			if (drawing) {
				thread(context, ...start, ...point, width, colors);
			}
			start = point;
			travelled = 0;
			drawing = !drawing;
		}
	}
	context.shadowColor = "transparent";
}

function pointsOf(definition) {
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	path.setAttribute("d", definition);
	const total = path.getTotalLength();
	return Array.from({ length: Math.floor(total * 2) }, (_, index) => {
		const { x, y } = path.getPointAtLength(index / 2);
		return [x, y];
	});
}

function pocket(name, colors, wearAmount) {
	const [width, height] = [pocketWidth * scale, pocketHeight * scale];
	const canvas = makeCanvas(width, height);
	const context = canvas.getContext("2d");
	const { cloth, weft } = weave(width, height, 4, 21);
	const shape = maskOf(outline);
	const soft = maskOf(outline, 9);
	const seam = maskOf(inset, 2.5);
	const seamWide = maskOf(inset, 9);
	const random = randomFrom(5);
	const blotches = Array.from({ length: 46 }, () => ({ size: 26 + random() * 80, value: random() - 0.42, x: random() * width, y: random() * height }));
	const coarse = new Float32Array(Math.ceil(width / 8) * Math.ceil(height / 8));
	const coarseWidth = Math.ceil(width / 8);
	for (let y = 0; y < height; y += 8) {
		for (let x = 0; x < width; x += 8) {
			let sum = 0;
			for (const blotch of blotches) {
				const distance = ((x - blotch.x) ** 2 + (y - blotch.y) ** 2) / (blotch.size * scale) ** 2;
				if (distance < 6) {
					sum += blotch.value * Math.exp(-distance);
				}
			}
			coarse[(y / 8) * coarseWidth + x / 8] = sum;
		}
	}
	const data = context.createImageData(width, height);
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			const index = y * width + x;
			const alpha = shape[index * 4 + 3];
			if (!alpha) {
				continue;
			}
			const value = cloth[index];
			const blotch = coarse[Math.floor(y / 8) * coarseWidth + Math.floor(x / 8)];
			const edge = 1 - Math.abs(soft[index * 4 + 3] / 255 - 0.62) * 3.4;
			const ridge = 1 - Math.abs(seam[index * 4 + 3] / 255 - 0.5) * 2;
			const inside = seamWide[index * 4 + 3] / 255;
			// The raised yarns lose their color first, along edges and seams.
			let wear = clamp(edge) * 0.72 + clamp(ridge) * 0.38 + clamp(blotch * 0.55) * inside;
			wear = clamp(wear * 0.8 + wearAmount * (0.62 + blotch * 0.3));
			wear = clamp(wear * (0.72 + value * 0.62));
			const fold = (1 - inside) * 0.12 + clamp(ridge) * 0.22;
			for (let channel = 0; channel < 3; channel += 1) {
				let color = mix(colors.warp[channel], colors.worn[channel], wear);
				if (weft[index]) {
					color = mix(color, colors.weft[channel], 0.3 + wear * 0.3);
				}
				color *= 1 + value * 0.2 - fold;
				data.data[index * 4 + channel] = color;
			}
			data.data[index * 4 + 3] = alpha;
		}
	}
	context.putImageData(data, 0, 0);
	context.scale(scale, scale);

	const { gold, ember, red } = colors.threads;
	// The hem across the top, then the seam around.
	sewAlong(context, pointsOf("M20 42H440"), gold, 3, 9, 4);
	sewAlong(context, pointsOf("M20 50H440"), gold, 3, 9, 4);
	sewAlong(context, pointsOf("M20 20L33 426Q34 435 43 439L222 515Q230 518 238 515L417 439Q426 435 427 426L440 20"), gold, 3, 9, 4);
	sewAlong(context, pointsOf("M29 58L41 420Q42 428 50 431L223 504Q230 507 237 504L410 431Q418 428 419 420L431 58"), gold, 3, 9, 4);

	context.save();
	context.shadowColor = "rgb(4 10 30 / 0.5)";
	context.shadowBlur = 9;
	context.shadowOffsetY = 5;
	context.fillStyle = ember[0];
	context.fill(flame);
	context.restore();
	satin(context, flame, -1.12, 4.6, gold, 11);
	const right = new Path2D();
	right.addPath(new Path2D("M236 100L330 100V400H230L230 352C278 316 276 264 248 264C236 264 230 274 230 282L214 236C230 208 240 172 236 128Z"));
	context.save();
	context.clip(flame);
	satin(context, right, 1.12, 4.6, ember, 12);
	context.restore();
	context.save();
	context.fillStyle = red[0];
	context.fill(heart);
	context.restore();
	satin(context, heart, 0.12, 4.2, red, 13, 26);

	const wave = (y) => `M48 ${y}q30 -34 61 0t61 0t60 0t61 0t61 0t60 0`;
	sewAlong(context, pointsOf(wave(402)), red, 5, 13, 5);
	sewAlong(context, pointsOf(wave(414)), red, 5, 13, 5);

	// Copper rivets hold the top corners.
	for (const x of [30, 430]) {
		const shine = context.createRadialGradient(x - 3, 28, 1, x, 31, 11);
		for (const [stop, color] of [[0, "#ffe3c4"], [0.35, "#d58d58"], [0.75, "#9c5a30"], [1, "#5d3218"]]) {
			shine.addColorStop(stop, color);
		}
		context.shadowColor = "rgb(4 10 30 / 0.6)";
		context.shadowBlur = 5;
		context.shadowOffsetY = 2;
		context.fillStyle = shine;
		context.beginPath();
		context.arc(x, 31, 9.5, 0, 7);
		context.fill();
		context.shadowColor = "transparent";
		context.strokeStyle = "rgb(60 28 10 / 0.5)";
		context.lineWidth = 1.2;
		context.beginPath();
		context.arc(x, 31, 5, 0, 7);
		context.stroke();
	}
	images[name] = [canvas.toDataURL(), 58];
}

const threads = {
	ember: ["#8a4a12", "#e08a2e", "#ffc27a"],
	gold: ["#94681c", "#e9b44c", "#ffe2a0"],
	red: ["#7c0f1c", "#d22a38", "#ff8a8a"],
};
const raw = { threads, warp: [38, 58, 104], weft: [120, 142, 184], worn: [146, 176, 216] };
const washed = { threads, warp: [92, 130, 180], weft: [186, 206, 230], worn: [222, 234, 246] };
if (wanted("pocket")) {
	pocket("pocket-dark", raw, 0);
	pocket("pocket-dark-worn", raw, 1.25);
	pocket("pocket-light", washed, 0);
	pocket("pocket-light-worn", washed, 1.25);
}
globalThis.images = images;
globalThis.done = true;

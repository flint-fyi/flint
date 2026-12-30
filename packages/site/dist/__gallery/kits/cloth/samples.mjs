// Draws the Darning Sampler's pieces: one darn for each plugin, and holes worn in the corners of frames.
import { drawDarn, randomFrom, weaves } from "./darn.mjs";
import { plugins } from "./plugins.mjs";

const images = {};
const scale = 2;
const size = 144 * scale;

const orders = [
	(a, b) => [[a], [b]],
	(a, b) => [[a, a, a, a, b, b, b, b], [a, a, a, a, b, b, b, b]],
	(a, b) => [[a, b], [a, b]],
	(a, b) => [[a, a, b], [b, b, a]],
	(a, b) => [[a, a, a, a, a, b], [a, a, a, a, a, b]],
	(a, b) => [[a, a, b, b], [a, b, b, a]],
	(a, b) => [[b, b, a, a, a, a], [a]],
];
const weaveOrder = [weaves.plain, weaves.twill, weaves.basket, weaves.plain, weaves.herringbone, weaves.satin, weaves.twill, weaves.plain];

for (const { first, index, second, slug } of plugins) {
	const canvas = Object.assign(document.createElement("canvas"), { height: size, width: size });
	const [warps, wefts] = orders[(index * 3 + 1) % orders.length](first, second);
	drawDarn(canvas.getContext("2d"), {
		centerX: size / 2,
		centerY: size / 2,
		count: 13,
		pitch: size / 23.5,
		seed: index + 40,
		warps,
		weave: weaveOrder[(index * 5 + 2) % weaveOrder.length],
		wefts,
	});
	images[`darn-${slug}`] = [canvas.toDataURL(), 60, 70];
}

// The hole shows the page through the frame, and the frame's own threads hang loose around it.
function hole(name, page, thread, shade) {
	const side = 132 * scale;
	const canvas = Object.assign(document.createElement("canvas"), { height: side, width: side });
	const context = canvas.getContext("2d");
	const random = randomFrom(23);
	const center = side / 2;
	const radiusAt = (angle) => side * (0.36 + Math.sin(angle * 2 + 0.7) * 0.055 + Math.sin(angle * 3 + 2.2) * 0.035 + Math.sin(angle * 5) * 0.018);
	const edge = Array.from({ length: 90 }, (_, index) => {
		const angle = (index / 90) * Math.PI * 2;
		const radius = radiusAt(angle) + (random() - 0.5) * 7;
		return [center + Math.cos(angle) * radius, center + Math.sin(angle) * radius];
	});
	context.fillStyle = page;
	context.beginPath();
	for (const [x, y] of edge) {
		context.lineTo(x, y);
	}
	context.closePath();
	context.fill();
	context.lineCap = "round";
	const step = 7.5;
	const draw = (startX, startY, middleX, middleY, endX, endY) => {
		for (const [color, width, shift] of [[shade, 4.4, 1.4], [thread, 3.4, 0]]) {
			context.strokeStyle = color;
			context.lineWidth = width;
			context.beginPath();
			context.moveTo(startX, startY + shift);
			context.quadraticCurveTo(middleX, middleY + shift, endX, endY + shift);
			context.stroke();
		}
	};
	for (const vertical of [true, false]) {
		for (let across = -center; across < center; across += step) {
			for (const direction of [-1, 1]) {
				// Walk out from the middle until the cloth starts.
				let along = 0;
				while (along < center && Math.hypot(across, along) < radiusAt(Math.atan2(vertical ? direction * along : across, vertical ? across : direction * along))) {
					along += 1;
				}
				if (along < 6 || along >= center - 4) {
					continue;
				}
				const long = random() < 0.16;
				const length = Math.min(along * 1.3, (long ? 30 + random() * 46 : 5 + random() ** 1.6 * 26));
				const bend = (random() - 0.5) * (long ? 34 : 13);
				const from = center + direction * (along + 6);
				const to = center + direction * (along - length);
				if (vertical) {
					draw(center + across, from, center + across, (from + to) / 2, center + across + bend, to);
				} else {
					draw(from, center + across, (from + to) / 2, center + across, to, center + across + bend + length * 0.12);
				}
			}
		}
	}
	images[name] = [canvas.toDataURL(), 88, 95];
}
hole("hole-light", "#ffffff", "#d3d8e1", "#9aa2b0");
hole("hole-dark", "#17181b", "#7c8492", "#0a0b0d");

// The end of the cloth: a few last rows of weaving, and threads of all lengths below them.
function fringe(name, thread, shade) {
	const [width, height] = [1440, 150];
	const canvas = Object.assign(document.createElement("canvas"), { height, width });
	const context = canvas.getContext("2d");
	const random = randomFrom(61);
	context.lineCap = "round";
	for (let x = 4; x < width; x += 8) {
		const length = 54 + random() ** 0.7 * 74;
		const bend = (random() - 0.5) * 20;
		for (const [color, size, shift] of [[shade, 4.6, 1.5], [thread, 3.6, 0]]) {
			context.strokeStyle = color;
			context.lineWidth = size;
			for (const wrap of [-width, 0, width]) {
				context.beginPath();
				context.moveTo(x + wrap + shift, 0);
				context.lineTo(x + wrap + shift, 40);
				context.quadraticCurveTo(x + wrap + shift, length * 0.7, x + wrap + bend + shift, length);
				context.stroke();
			}
		}
	}
	for (let row = 0; row < 7; row += 1) {
		for (let index = 0; index < width / 8; index += 1) {
			if ((index + row) % 2 === 0) {
				const y = 3 + row * 6 + Math.max(0, row - 3) * 2.5;
				context.fillStyle = shade;
				context.fillRect(index * 8 - 1, y + 1.2, 10, 4);
				context.fillStyle = thread;
				context.fillRect(index * 8 - 1, y, 10, 4);
			}
		}
	}
	images[name] = [canvas.toDataURL(), 70, 80];
}
fringe("fringe-light", "#dfe3ea", "#a9b0bd");
fringe("fringe-dark", "#4b515c", "#0b0c0e");

// Plain cloth, for frames. Tiles.
function linen(name, light, dark) {
	const count = 32;
	const pitch = 6;
	const canvas = Object.assign(document.createElement("canvas"), { height: count * pitch, width: count * pitch });
	const context = canvas.getContext("2d");
	const random = randomFrom(9);
	const levels = Array.from({ length: count * 2 }, () => 0.75 + random() * 0.5);
	for (let row = 0; row < count; row += 1) {
		for (let column = 0; column < count; column += 1) {
			const over = (row + column) % 2 === 0;
			context.fillStyle = over ? light : dark;
			context.globalAlpha = levels[over ? column : count + row];
			context.fillRect(column * pitch, row * pitch, pitch - 1, pitch - 1);
		}
	}
	images[name] = [canvas.toDataURL(), 60, 40];
}
linen("linen-light", "rgb(255 255 255 / 0.35)", "rgb(60 72 96 / 0.02)");
linen("linen-dark", "rgb(255 255 255 / 0.018)", "rgb(0 0 0 / 0.07)");
globalThis.images = images;
globalThis.done = true;

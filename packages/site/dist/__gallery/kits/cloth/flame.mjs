// Draws the still part of the homepage's darn, once for each color mode.
import { crossing, piece, randomFrom, weaves } from "./darn.mjs";
import { cells, columns, distanceFromHole, rows, stringWidth, warp } from "./flame-darn.mjs";

const images = {};
const pitch = 20;
const thread = pitch * 0.9;
const gap = (pitch - thread) / 2;

function draw(name, { cloth, clothShade, hollow, hollowShade, string }) {
	const canvas = Object.assign(document.createElement("canvas"), { height: rows * pitch, width: columns * pitch });
	const context = canvas.getContext("2d");
	const random = randomFrom(5);
	const at = (column, row) => cells[row]?.[column] ?? "";

	const outline = new Path2D();
	for (let turn = 0; turn < 360; turn += 1) {
		const [x, y] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
		let reach = 4;
		while (distanceFromHole(columns / 2 + x * reach, rows / 2 + y * reach) < 0.2) {
			reach += 0.1;
		}
		outline.lineTo((columns / 2 + x * reach) * pitch, (rows / 2 + y * reach) * pitch);
	}
	outline.closePath();
	context.fillStyle = hollow;
	context.fill(outline);
	// Shade under the cloth's edge, deepest at the top.
	context.save();
	context.clip(outline);
	context.strokeStyle = hollowShade;
	for (const width of [30, 60, 90]) {
		context.globalAlpha = 0.3;
		context.lineWidth = width;
		context.save();
		context.translate(0, 12);
		context.stroke(outline);
		context.restore();
	}
	context.restore();
	context.globalAlpha = 1;

	// The cloth's own weave is twice as fine as the darning thread.
	const fine = pitch / 2;
	for (let row = 0; row < rows * 2; row += 1) {
		for (let column = 0; column < columns * 2; column += 1) {
			const away = distanceFromHole((column + 0.5) / 2, (row + 0.5) / 2);
			if (away > 0 && away < 6.5) {
				context.globalAlpha = (1 - away / 6.5) ** 1.3;
				crossing(context, column * fine, row * fine, fine, cloth, cloth, (column + row) % 2 === 0);
			}
		}
	}
	context.globalAlpha = 1;

	// Broken ends of the cloth hang into the hole.
	context.lineCap = "round";
	for (let row = 0; row < rows; row += 1) {
		for (let column = 0; column < columns; column += 1) {
			if (!at(column, row)) {
				continue;
			}
			for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
				if (at(column + x, row + y)) {
					continue;
				}
				for (let count = 0; count < 2; count += 1) {
					const startX = (column + 0.5 + x * 0.7 + (x ? 0 : count * 0.5 - 0.25)) * pitch;
					const startY = (row + 0.5 + y * 0.7 + (y ? 0 : count * 0.5 - 0.25)) * pitch;
					const length = (0.7 + random() ** 2 * 3.6) * pitch;
					const bend = (random() - 0.5) * pitch * 1.7;
					const [endX, endY] = [startX - x * length + (y ? bend : 0), startY - y * length + (x ? bend + length * 0.12 : 0)];
					for (const [color, width, shift] of [[clothShade, 7, 1.5], [cloth, 6, 0]]) {
						context.strokeStyle = color;
						context.lineWidth = width;
						context.beginPath();
						context.moveTo(startX, startY + shift);
						context.quadraticCurveTo(startX - x * length * 0.6, startY - y * length * 0.6 + shift, endX, endY + shift);
						context.stroke();
					}
				}
			}
		}
	}

	// Every other column is strung with a thin thread, ready for weaving. The flame's own threads are thick and yellow.
	const thin = pitch * stringWidth;
	for (let column = 0; column < columns; column += 1) {
		const inside = cells.map((line, row) => (line[column] ? row : -1)).filter((row) => row >= 0);
		if (inside.length < 3) {
			continue;
		}
		const [first, last] = [inside[0], inside.at(-1)];
		if (column % 2 === 0) {
			context.shadowColor = "rgb(0 0 0 / 0.5)";
			context.shadowOffsetX = 5;
			context.shadowOffsetY = 3;
			context.shadowBlur = 4;
			piece(context, (column + 0.5) * pitch - thin / 2, first * pitch - 6, (last - first + 1) * pitch + 12, thin, string, true);
			context.shadowColor = "transparent";
			for (const [edge, direction] of [[first, -1], [last, 1]]) {
				const ends = 2 + Math.floor(random() * 3);
				for (let step = 1.6; step < ends; step += 1.4) {
					const y = edge + direction * step;
					piece(context, (column + 0.5) * pitch - thin / 2, y * pitch, pitch * 0.8, thin, string, true);
				}
			}
		}
	}

	// The flame, the heart and the squiggle.
	for (let row = 0; row < rows; row += 1) {
		for (let column = 0; column < columns; column += 1) {
			const color = at(column, row);
			if (color.startsWith("#")) {
				const weave = color === "#cf0f56" || color === "#2148d8" ? weaves.satin : (x, y) => (x + y) % 3 !== 0;
				const own = color === "#2148d8" ? "#7fa0ff" : warp;
				crossing(context, column * pitch, row * pitch, pitch, own, color, weave(column, row));
			}
		}
	}
	images[name] = [canvas.toDataURL(), 48, 60];
}
// By day the hole shows a pale blue lining, and by night it is dark: neither mode has a patch of the other in it.
draw("flame-light", { cloth: "#f6f7f9", clothShade: "#8292b0", hollow: "#b7cdf0", hollowShade: "#6d8cc4", string: "#fbfcfe" });
draw("flame-dark", { cloth: "#3b4049", clothShade: "#0a0b0d", hollow: "#060708", hollowShade: "#000000", string: "#8b929e" });

// The logo: the same flame, woven coarsely enough to read at the size of a header.
{
	const step = 18;
	const canvas = Object.assign(document.createElement("canvas"), { height: 18 * step, width: 16 * step });
	const context = canvas.getContext("2d");
	for (let row = 0; row < 18; row += 1) {
		for (let column = 0; column < 16; column += 1) {
			const color = cells[8 + row * 3]?.[4 + column * 3 + 1];
			if (color?.startsWith("#")) {
				crossing(context, column * step, row * step, step, color === "#2148d8" ? "#7fa0ff" : color === "#cf0f56" ? color : warp, color, (row + column) % 2 === 0);
			}
		}
	}
	images.logo = [canvas.toDataURL(), 90, 100];
}
globalThis.images = images;
globalThis.done = true;

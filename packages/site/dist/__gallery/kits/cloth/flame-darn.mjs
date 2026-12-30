// The large darn on the Darning Sampler's homepage: a hole strung with yellow thread, and a flame woven into it.
import { randomFrom } from "./darn.mjs";

export const columns = 54;
export const rows = 68;
export const warp = "#ffbd2b";
export const fill = "#58b1f7";
export const stringWidth = 0.3;

const context = document.createElement("canvas").getContext("2d");
const flame = new Path2D("M28 8C30 16 41.4 23 41.4 36.5C41.4 46 35.500 51.500 27 51.500C18.500 51.500 12.500 46 12.500 37C12.500 30 16.500 26 18 20.500C20.500 22 22.500 24.500 23.200 27.500C26 23 28.500 16 28 8Z");
const heart = new Path2D("M27 48.500C17.500 42 18.500 32 23.800 32C26 32 27 34 27 35.500C27 34 28 32 30.200 32C35.500 32 36.500 42 27 48.500Z");

const random = randomFrom(31);
const wobble = Array.from({ length: 8 }, (_, index) => ({ phase: random() * 6.28, size: (0.6 + random()) / (1 + index * 0.45), turns: index + 2 }));

// How far a point is outside the hole's edge, in crossings. Negative inside it.
export function distanceFromHole(x, y) {
	const [acrossRadius, downRadius] = [columns / 2 - 7, rows / 2 - 8];
	const angle = Math.atan2((y - rows / 2) / downRadius, (x - columns / 2) / acrossRadius);
	const edge = 1 + wobble.reduce((sum, { phase, size, turns }) => sum + Math.sin(angle * turns + phase) * size, 0) / 24;
	const reach = Math.hypot((x - columns / 2) / acrossRadius, (y - rows / 2) / downRadius);
	return (reach - edge) * ((acrossRadius + downRadius) / 2);
}
const isHole = (column, row) => distanceFromHole(column + 0.5, row + 0.5) < 0;

// What fills each crossing: "" for cloth, "strung" where there are only strings, and otherwise the color woven in.
export const cells = Array.from({ length: rows }, (_, row) =>
	Array.from({ length: columns }, (__, column) => {
		if (!isHole(column, row)) {
			return "";
		}
		const [x, y] = [column + 0.5, row + 0.5];
		if (context.isPointInPath(heart, x, y)) {
			return "#cf0f56";
		}
		if (context.isPointInPath(flame, x, y)) {
			return row > 39 ? "#ffa026" : row > 28 ? "#ff7a1c" : "#fa4a1e";
		}
		if (Math.abs(row + 0.5 - (56.500 + Math.sin(((column - 5) / 11) * Math.PI * 2) * 1.9)) < 1.6 && column > 8 && column < 45) {
			return "#2148d8";
		}
		return "strung";
	}),
);

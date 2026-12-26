// Draws Op Art's stripes: upright ones, so that scrolling past them changes nothing on the screen, pushed sideways by the height of whatever is under them.
import { distances, flame, heart } from "./relief.mjs";

const box = [-20, -15, 180, 210];
const [columns, rows] = [1260, 1470];
const grid = (shape) => distances(shape, { box, columns, rows });
const smallHeart = 'transform="translate(69.7 105) scale(.84) translate(-69.7 -105)"';
export const shapes = {
	flame: grid(`<path d="${flame}" fill="#fff"/>`),
	heart: grid(`<path d="${heart}" fill="#fff" ${smallHeart}/>`),
	squiggle: grid('<path d="M15 170L36.8 153L58.6 170L80.4 153L102.2 170L124 153" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>'),
};

// How far inside a shape a point is, between the grid's points.
export function inside(shape, x, y) {
	const column = ((x - box[0]) / box[2]) * columns - 0.5;
	const row = ((y - box[1]) / box[3]) * rows - 0.5;
	if (column < 0 || row < 0 || column >= columns - 1 || row >= rows - 1) {
		return -50;
	}
	const [i, j] = [Math.floor(column), Math.floor(row)];
	const [a, b] = [column - i, row - j];
	const at = j * columns + i;
	return (shape[at] * (1 - a) + shape[at + 1] * a) * (1 - b) + (shape[at + columns] * (1 - a) + shape[at + columns + 1] * a) * b;
}
export const smooth = (value, width) => {
	const part = Math.max(0, Math.min(1, value / width));
	return part * part * (3 - 2 * part);
};
// Rises fast at the edge and then levels off, so the outline reads as a fold.
export const dome = (value, width) => {
	const part = Math.max(0, Math.min(1, value / width));
	return 1 - (1 - part) ** 2.2;
};

const short = (value) => value.toFixed(2).replace(/\.?0+$/, "");

// Every edge of every stripe, as a list of x values, one for each y.
export function edges({ from, to, pitch, share = () => 0.5, ys, push }) {
	const found = [];
	for (let stripe = Math.ceil(from / pitch); stripe * pitch < to; stripe += 1) {
		const middle = stripe * pitch;
		const half = (pitch * share(middle)) / 2;
		found.push(...[middle - half, middle + half].map((x) => ({ rest: x, xs: ys.map((y) => x + push(x, y)) })));
	}
	// Where the slope is steepest the edges would cross. They crowd together there instead.
	for (const row of ys.keys()) {
		for (let at = 1; at < found.length; at += 1) {
			found[at].xs[row] = Math.max(found[at].xs[row], found[at - 1].xs[row] + 0.28);
		}
	}
	// Averaging neighbors takes the steps out of those crowded lines, and can't make them cross.
	for (let pass = 0; pass < 2; pass += 1) {
		for (const edge of found) {
			edge.xs = edge.xs.map((x, row, all) => (all[Math.max(0, row - 1)] + 2 * x + all[Math.min(all.length - 1, row + 1)]) / 4);
		}
	}
	return found;
}
// Drops the points a straight line would pass through anyway.
function thin(points, most = 0.045) {
	const keep = [points[0]];
	let from = 0;
	for (let to = 2; to < points.length; to += 1) {
		const [[ax, ay], [bx, by]] = [points[from], points[to]];
		const fits = points.slice(from + 1, to).every(([x, y]) => Math.abs(ax + ((bx - ax) * (y - ay)) / (by - ay || 1) - x) < most);
		if (!fits) {
			from = to - 1;
			keep.push(points[from]);
		}
	}
	return [...keep, points.at(-1)];
}
export function toPath(list, ys, [top, bottom] = [ys[0], ys.at(-1)]) {
	let path = "";
	for (let at = 0; at < list.length; at += 2) {
		const side = ({ rest, xs }) => {
			const straight = xs.every((x) => Math.abs(x - rest) < 0.02);
			return straight ? [[rest, top], [rest, bottom]] : thin([...(top < ys[0] ? [[rest, top]] : []), ...xs.map((x, index) => [x, ys[index]]), ...(bottom > ys.at(-1) ? [[rest, bottom]] : [])]);
		};
		path += `M${[...side(list[at]), ...side(list[at + 1]).reverse()].map(([x, y]) => `${short(x)} ${short(y)}`).join("L")}Z`;
	}
	return path;
}
export const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);

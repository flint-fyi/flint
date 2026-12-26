// One thread, drawn once as a still picture: a smooth line through the points it's given, twisted from lighter and darker strands.
import { random } from "./noise.js";

const space = "http://www.w3.org/2000/svg";
const round = (value) => Math.round(value * 10) / 10;

export function draw(name, attributes = {}, ...children) {
	const element = document.createElementNS(space, name);
	for (const [key, value] of Object.entries(attributes)) {
		element.setAttribute(key, value);
	}
	element.append(...children);
	return element;
}

// Points from one place to another that stray to either side, the way a dropped thread lies.
export function wander([fromX, fromY], [toX, toY], { by = 9, every = 110, seed = 1 } = {}) {
	const next = random(seed);
	const length = Math.hypot(toX - fromX, toY - fromY);
	const count = Math.max(2, Math.round(length / every));
	const across = [-(toY - fromY) / length, (toX - fromX) / length];
	return Array.from({ length: count - 1 }, (_, index) => {
		const share = (index + 1 + (next() - 0.5) * 0.5) / count;
		const stray = (index % 2 ? 1 : -1) * by * (0.35 + next() * 0.65);
		return [fromX + (toX - fromX) * share + across[0] * stray, fromY + (toY - fromY) * share + across[1] * stray];
	});
}

// A loose loop on the way, with its bottom on the line. `way` is 1 going right and -1 going left.
export const loop = (x, y, across, down, way = 1) =>
	Array.from({ length: 9 }, (_, index) => {
		const at = Math.PI / 2 - way * (0.3 + (index / 8) * (Math.PI * 2 - 0.6));
		return [x + Math.cos(at) * across, y - down + Math.sin(at) * down];
	});

// Catmull-Rom through the points, as cubic curves. A short stretch beside a long one keeps its own pace, so it doesn't bulge.
const curves = (points) => {
	const pull = (point, before, after, length) => {
		const [x, y] = [after[0] - before[0], after[1] - before[1]];
		const reach = Math.min(1 / 6, (length * 0.36) / (Math.hypot(x, y) || 1));
		return [point[0] + x * reach, point[1] + y * reach];
	};
	return points.slice(1).map((end, index) => {
		const start = points[index];
		const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
		return [start, pull(start, points[index - 1] ?? start, end, length), pull(end, points[index + 2] ?? end, start, length), end];
	});
};

export function thread(points, { seed = 5 } = {}) {
	const parts = curves(points);
	const d = `M${points[0].map(round)}${parts.map(([, one, two, end]) => `C${[one, two, end].map((point) => point.map(round)).join(" ")}`).join("")}`;
	const next = random(seed);
	const strands = ["", ""];
	let strays = "";
	let since = 0;
	let count = 0;
	let last = points[0];
	for (const [a, b, c, e] of parts) {
		const steps = Math.ceil(Math.hypot(e[0] - a[0], e[1] - a[1]) / 1.4);
		for (let step = 1; step <= steps; step += 1) {
			const at = step / steps;
			const [x, y] = [0, 1].map((axis) => (1 - at) ** 3 * a[axis] + 3 * (1 - at) ** 2 * at * b[axis] + 3 * (1 - at) * at ** 2 * c[axis] + at ** 3 * e[axis]);
			since += Math.hypot(x - last[0], y - last[1]);
			// Two plies wound round each other: a light and a dark slanted strand by turns.
			if (since >= 3.1) {
				since = 0;
				count += 1;
				const along = Math.atan2(y - last[1], x - last[0]);
				const [offX, offY] = [Math.cos(along + 0.72) * 2.3, Math.sin(along + 0.72) * 2.3];
				strands[count % 2] += `M${round(x - offX)} ${round(y - offY)}L${round(x + offX)} ${round(y + offY)}`;
				if (next() < 0.16) {
					const way = along + (next() < 0.5 ? 1 : -1) * (0.35 + next() * 0.7);
					const bend = way + (next() - 0.5) * 2.4;
					const reach = 4 + next() * 6;
					strays += `M${round(x)} ${round(y)}q${round(Math.cos(way) * reach * 0.6)} ${round(Math.sin(way) * reach * 0.6)} ${round(Math.cos(way) * reach * 0.6 + Math.cos(bend) * reach * 0.5)} ${round(Math.sin(way) * reach * 0.6 + Math.sin(bend) * reach * 0.5)}`;
				}
			}
			last = [x, y];
		}
	}
	return draw("g", { class: "thread" }, draw("path", { class: "t-shadow", d }), draw("path", { class: "t-strays", d: strays }), draw("path", { class: "t-main", d }), draw("path", { class: "t-deep", d: strands[0] }), draw("path", { class: "t-light", d: strands[1] }));
}

// The cut edge of a piece of felt: short fibers all the way round, following the element's own rounded corners.
export function fuzz(elements) {
	const measured = elements.map((element) => {
		const style = getComputedStyle(element);
		const corners = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((corner) => {
			const [across, down = across] = style[`border${corner}Radius`].split(" ").map(Number.parseFloat);
			return [across, down];
		});
		return { corners, element, height: element.offsetHeight, width: element.offsetWidth };
	});
	for (const [place, { corners, element, height, width }] of measured.entries()) {
		const [topLeft, topRight, bottomRight, bottomLeft] = corners;
		const fit = Math.min(1, width / (topLeft[0] + topRight[0]), width / (bottomLeft[0] + bottomRight[0]), height / (topLeft[1] + bottomLeft[1]), height / (topRight[1] + bottomRight[1]));
		const next = random(31 + place);
		const paths = ["", ""];
		const tuft = (x, y, angle) => {
			const way = angle + (next() - 0.5) * 2.1;
			const reach = 1.5 + next() ** 2 * 6;
			const bend = way + (next() - 0.5) * 2.6;
			paths[next() < 0.6 ? 0 : 1] += `M${round(x - Math.cos(angle) * 2)} ${round(y - Math.sin(angle) * 2)}q${round(Math.cos(way) * reach * 0.6)} ${round(Math.sin(way) * reach * 0.6)} ${round(Math.cos(way) * reach * 0.6 + Math.cos(bend) * reach * 0.5)} ${round(Math.sin(way) * reach * 0.6 + Math.sin(bend) * reach * 0.5)}`;
		};
		const side = (fromX, fromY, toX, toY, angle) => {
			const count = Math.hypot(toX - fromX, toY - fromY) / 1.5;
			for (let index = 0; index < count; index += 1) {
				const at = next();
				tuft(fromX + (toX - fromX) * at, fromY + (toY - fromY) * at, angle);
			}
		};
		const corner = (x, y, [across, down], start) => {
			const count = ((across + down) * 0.785) / 1.5;
			for (let index = 0; index < count; index += 1) {
				const at = start + next() * (Math.PI / 2);
				tuft(x + Math.cos(at) * across, y + Math.sin(at) * down, Math.atan2(Math.sin(at) * across, Math.cos(at) * down));
			}
		};
		const [tl, tr, br, bl] = corners.map((pair) => pair.map((value) => value * fit));
		side(tl[0], 0, width - tr[0], 0, -Math.PI / 2);
		side(width, tr[1], width, height - br[1], 0);
		side(bl[0], height, width - br[0], height, Math.PI / 2);
		side(0, tl[1], 0, height - bl[1], Math.PI);
		corner(tl[0], tl[1], tl, Math.PI);
		corner(width - tr[0], tr[1], tr, -Math.PI / 2);
		corner(width - br[0], height - br[1], br, 0);
		corner(bl[0], height - bl[1], bl, Math.PI / 2);
		element.querySelector(":scope > .fuzz")?.remove();
		element.prepend(draw("svg", { "aria-hidden": "true", class: "fuzz", height, width }, draw("path", { d: paths[0] }), draw("path", { class: "fuzz-light", d: paths[1] })));
	}
}

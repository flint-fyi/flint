// Draws the outlines of sewing pattern pieces around whatever the page puts in them.
//
// Neighbors share one seam: both follow the same curve, each on its own side of it, so they always interlock.
// Rows of a [data-mesh] element are split by curves across, and the pieces in a row by curves down. A mesh can hold another.
//   data-top="hem:30"      on a row's first piece: the curve above it, and how far it swings in pixels
//   data-side="princess:24" on a piece: the curve between it and the next
//   data-notch="0.3 0.7:2"  on a piece: where the notches on its right seam are, and how many. The piece beside it gets the same ones
//   data-marks="grain:-24,0.2,0.8 ..." symbols, placed from the piece's edges

const gap = 7;
const reach = 140;

const curves = {
	armhole: (u) => 1 - 2 * Math.exp(-(((u - 0.55) / 0.2) ** 2)),
	flat: () => 0,
	gore: (u) => 2 * u - 1 + 0.16 * Math.sin(Math.PI * u),
	hem: (u) => 1 - 2 * (2 * u - 1) ** 2,
	hip: (u) => Math.sin(Math.PI * u) ** 2 * 1.5 * (1 - 0.8 * u) - 0.35,
	princess: (u) => 1.12 * Math.sin(Math.PI * 2 * u) * (1 - (2 * u - 1) ** 6),
	shoulder: (u) => Math.cos(Math.PI * Math.min(1, u * 1.25)),
	waist: (u) => 2 * (2 * u - 1) ** 2 - 1,
};

const parse = (text = "flat:0", scale = 1) => {
	const [name, size = "0"] = text.split(":");
	return { shape: curves[name.replace("-", "")] ?? curves.flat, swing: (name.startsWith("-") ? -1 : 1) * Number(size) * scale };
};

// A smooth value from -1 to 1 that only depends on where it is, for a hand that isn't quite steady.
const waver = (value, seed) => {
	const at = (index) => {
		const raw = Math.sin((index + seed * 57) * 127.1) * 43758.5453;
		return (raw - Math.floor(raw)) * 2 - 1;
	};
	const left = Math.floor(value);
	const share = value - left;
	const eased = share * share * (3 - 2 * share);
	return at(left) * (1 - eased) + at(left + 1) * eased;
};

const line = (from, to, point) => {
	const steps = Math.min(400, Math.max(24, Math.ceil((to - from) / 9)));
	return Array.from({ length: steps + 1 }, (_, index) => point(from + ((to - from) * index) / steps));
};

export function shift(points, distance) {
	return points.map((point, index) => {
		const before = points[Math.max(0, index - 1)];
		const after = points[Math.min(points.length - 1, index + 1)];
		const across = after[0] - before[0];
		const down = after[1] - before[1];
		const length = Math.hypot(across, down) || 1;
		return [point[0] - (down / length) * distance, point[1] + (across / length) * distance];
	});
}

// Where one line ends and the next begins.
function corner(first, second) {
	for (let index = first.length - 1; index > 0; index -= 1) {
		const [ax, ay] = first[index - 1];
		const [bx, by] = first[index];
		for (let other = 1; other < second.length; other += 1) {
			const [cx, cy] = second[other - 1];
			const [dx, dy] = second[other];
			const divisor = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
			if (divisor === 0) {
				continue;
			}
			const share = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / divisor;
			const along = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / divisor;
			if (share >= 0 && share <= 1 && along >= 0 && along <= 1) {
				return { first: index, point: [ax + (bx - ax) * share, ay + (by - ay) * share], second: other };
			}
		}
	}
}

// The outline of the space between four lines, `distance` in from each. Goes clockwise from the top left.
function outline(sides, distance) {
	const lines = [sides.top, sides.right, [...sides.bottom].reverse(), [...sides.left].reverse()].map((side) => shift(side, distance));
	const corners = lines.map((side, index) => corner(lines.at(index - 1), side));
	if (corners.includes(undefined)) {
		return undefined;
	}
	return lines.map((side, index) => [corners[index].point, ...side.slice(corners[index].second, corners[(index + 1) % 4].first), corners[(index + 1) % 4].point]);
}

const round = (value) => Math.round(value * 10) / 10;
const path = (points, open) => `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}${open ? "" : "Z"}`;

export function drawPattern(host, { chalk = false, done, seams = {} } = {}) {
	const base = host.getBoundingClientRect();
	const compact = base.width < 700;
	const allowance = compact ? 8 : 15;
	const scale = compact ? 0.55 : 1;
	const boxOf = (element) => {
		const box = element.getBoundingClientRect();
		return { bottom: box.bottom - base.top, left: box.left - base.left, right: box.right - base.left, top: box.top - base.top };
	};
	const pieces = [];

	const divide = (mesh, sides, box) => {
		const children = [...mesh.children].filter((child) => child.matches("[data-piece], [data-mesh]") && child.getClientRects().length > 0).map((element) => ({ box: boxOf(element), element }));
		const rows = [];
		for (const child of children) {
			const row = rows.at(-1);
			if (row && child.box.top < Math.min(...row.map((other) => other.box.bottom)) - 1) {
				row.push(child);
			} else {
				rows.push([child]);
			}
		}
		let top = sides.top;
		for (const [index, row] of rows.entries()) {
			const next = rows[index + 1];
			const floor = Math.max(...row.map((child) => child.box.bottom));
			let bottom = sides.bottom;
			if (next) {
				const middle = (floor + Math.min(...next.map((child) => child.box.top))) / 2;
				const { shape, swing } = parse(next[0].element.dataset.top, scale);
				bottom = line(box.left - reach, box.right + reach, (x) => [x, middle + shape(Math.min(1, Math.max(0, (x - box.left) / (box.right - box.left)))) * swing]);
			}
			const ceiling = Math.min(...row.map((child) => child.box.top));
			let left = sides.left;
			let from = box.left;
			for (const [place, child] of row.entries()) {
				const beside = row[place + 1];
				let right = sides.right;
				let to = box.right;
				if (beside) {
					const custom = seams[child.element.dataset.side];
					to = (child.box.right + beside.box.left) / 2;
					const { shape, swing } = parse(child.element.dataset.side, scale);
					right = custom
						? custom({ base, boxOf, child: child.element, height: [ceiling - reach, floor + reach], line })
						: line(ceiling - reach, floor + reach, (y) => [to + shape(Math.min(1, Math.max(0, (y - ceiling + 46) / (floor - ceiling + 92)))) * swing, y]);
				}
				const cell = { bottom, left, right, top };
				if (child.element.matches("[data-mesh]")) {
					divide(child.element, cell, { ...child.box, left: from, right: to });
				} else {
					pieces.push({ ...child, before: row[place - 1]?.element, beside, sides: cell });
				}
				left = right;
				from = to;
			}
			top = bottom;
		}
	};

	const width = base.width;
	const height = base.height;
	const { shape, swing } = parse(host.dataset.top, scale);
	const { shape: hemShape, swing: hemSwing } = parse(host.dataset.hem, scale);
	const headroom = Math.abs(swing);
	divide(
		host,
		{
			bottom: line(-reach, width + reach, (x) => [x, height - Math.abs(hemSwing) - gap + hemShape(Math.min(1, Math.max(0, x / width))) * hemSwing]),
			left: line(-reach, height + reach, (y) => [0, y]),
			right: line(-reach, height + reach, (y) => [width, y]),
			top: line(-reach, width + reach, (x) => [x, headroom + shape(Math.min(1, Math.max(0, x / width))) * swing]),
		},
		{ left: 0, right: width },
	);

	const unsteady = (points, seed) => (chalk ? points.map(([x, y]) => [x + waver((x + y) / 34, seed) * 0.9, y + waver((x - y) / 41, seed + 3) * 0.9]) : points);
	// A stroke of chalk is a firm line with crumbs beside it.
	const stroke = (kind, d) => (chalk ? `<path class="p-crumbs p-${kind}" d="${d}"/><path class="p-${kind}" d="${d}"/>` : `<path class="p-${kind}" d="${d}"/>`);

	const symbols = {
		button: (x, y) => stroke("mark", `M${x - 7} ${y - 7}l14 14M${x + 7} ${y - 7}l-14 14`),
		dart: (x, y, size, half = 16) => stroke("dart", `M${x - half} ${y}Q${x - 5} ${y + size * 0.55} ${x} ${y + size}Q${x + 5} ${y + size * 0.55} ${x + half} ${y}`) + stroke("fine", `M${x} ${y}V${y + size - 12}`) + `<circle class="p-dot" cx="${x}" cy="${y + size}" r="4.500"/>`,
		fisheye: (x, y, size, half = 13) => stroke("dart", `M${x} ${y}Q${x - half * 2} ${y + size / 2} ${x} ${y + size}Q${x + half * 2} ${y + size / 2} ${x} ${y}`) + stroke("fine", `M${x} ${y + 12}V${y + size - 10}`),
		fold: (x, y, size) => stroke("mark", `M${x + 8} ${y - 6}L${x} ${y}L${x + 8} ${y + 6}M${x} ${y}H${x + 24}V${y + size}H${x}M${x + 8} ${y + size - 6}L${x} ${y + size}L${x + 8} ${y + size + 6}`),
		grain: (x, y, size) => stroke("mark", `M${x} ${y}V${y + size}M${x - 6} ${y + 13}L${x} ${y}L${x + 6} ${y + 13}M${x - 6} ${y + size - 13}L${x} ${y + size}L${x + 6} ${y + size - 13}`),
		hole: (x, y, size = 26) => stroke("mark", `M${x} ${y}h${size}M${x} ${y - 5}v10M${x + size} ${y - 5}v10`),
		lengthen: (x, y, size) => stroke("fine", `M${x} ${y}h${size}M${x} ${y + 7}h${size}`),
	};

	// How far each symbol reaches from its place: left, right, up and down.
	const extents = {
		button: () => [7, 7, 7, 7],
		dart: (size, half = 16) => [half, half, 0, size + 5],
		fisheye: (size, half = 13) => [half, half, 0, size],
		fold: (size) => [0, 24, 6, size + 6],
		grain: (size) => [6, 6, 0, size],
		hole: (size = 26) => [0, size, 5, 5],
		lengthen: (size) => [0, size, 0, 7],
	};
	const range = document.createRange();
	const wordsIn = (element) => {
		const found = [...element.querySelectorAll(".sl-link-button, .install-command")].map((child) => child.getBoundingClientRect());
		const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			if (walker.currentNode.data.trim()) {
				range.selectNodeContents(walker.currentNode);
				found.push(...range.getClientRects());
			}
		}
		return found.map(({ bottom, left, right, top }) => ({ bottom: bottom - base.top, left: left - base.left, right: right - base.left, top: top - base.top }));
	};
	const words = new Map(compact ? [] : pieces.filter(({ element }) => element.dataset.marks).map(({ element }) => [element, wordsIn(element)]));

	const drawn = pieces.map(({ before, beside, box, element, sides }, index) => {
		const cut = outline(sides, gap);
		const stitch = outline(sides, gap + allowance);
		if (!cut || !stitch) {
			return "";
		}
		const shapePath = path(unsteady(cut.flat(), index));
		const notches = [];
		const cutNotches = (side, distance, text) => {
			const points = shift(side, distance);
			const [low, high] = [box.top, box.bottom];
			for (const [, share, count = "1"] of (text ?? "").matchAll(/([\d.]+)(?::(\d))?/g)) {
				for (let number = 0; number < Number(count); number += 1) {
					const y = low + (high - low) * Number(share) + (number - (Number(count) - 1) / 2) * 15;
					const at = points.findIndex((point) => point[1] >= y);
					if (at < 1) {
						continue;
					}
					const [px, py] = points[at];
					const [qx, qy] = points[at - 1];
					const length = Math.hypot(px - qx, py - qy);
					const [tx, ty] = [(px - qx) / length, (py - qy) / length];
					const inward = Math.sign(distance) * 10;
					notches.push(`M${round(px - tx * 6)} ${round(py - ty * 6)}L${round(px - ty * inward)} ${round(py + tx * inward)}L${round(px + tx * 6)} ${round(py + ty * 6)}Z`);
				}
			}
		};
		// Down a line, the piece on its left is on the side that a positive shift goes to.
		if (beside) {
			cutNotches(sides.right, gap, element.dataset.notch);
		}
		if (before) {
			cutNotches(sides.left, -gap, before.dataset.notch);
		}
		// A symbol without room beside the words is left out, and so is the rest of its row.
		const crowded = new Set();
		const placed = compact ? [] : [...(element.dataset.marks ?? "").matchAll(/(\w+):(\S+)/g)]
			.map(([, name, numbers]) => {
				const [x, y, size, ...rest] = numbers.split(",").map((text) => {
					const number = Number.parseFloat(text);
					return { number, share: text.endsWith("%") };
				});
				const horizontal = x.share ? box.left + ((box.right - box.left) * x.number) / 100 : x.number < 0 ? box.right + x.number : box.left + x.number;
				// "edge" starts a symbol on the piece's own top edge.
				const edge = sides.top.find((point) => point[0] >= horizontal)?.[1] + gap;
				const place = (entry) => (entry.share ? ((box.bottom - box.top) * entry.number) / 100 : entry.number);
				const vertical = Number.isNaN(y.number) ? edge : y.number < 0 ? box.bottom + place(y) : box.top + place(y);
				const numbersLeft = [size && round(place(size)), ...rest.map(({ number }) => number)];
				const [before, after, up, down] = extents[name](...numbersLeft);
				if (words.get(element).some((box) => horizontal - before < box.right + 12 && horizontal + after > box.left - 12 && vertical - up < box.bottom + 8 && vertical + down > box.top - 8)) {
					crowded.add(name);
				}
				return [name, () => symbols[name](round(horizontal), round(vertical), ...numbersLeft)];
			});
		const marks = placed.filter(([name]) => !crowded.has(name)).map(([, drawIt]) => drawIt()).join("");
		element.dataset.piece = String(index);
		return `<g class="p-piece" data-tone="${element.dataset.tone ?? ""}"><path class="p-cloth" d="${shapePath}"/><g class="p-lit" data-for="${index}"><path class="p-tint" d="${shapePath}"/>${chalk ? "" : `<path class="p-hatch" d="${path(stitch.flat())}"/>`}<path class="p-stitch-lit" d="${path(unsteady(stitch.flat(), index + 9))}"/></g>${stroke("stitch", path(unsteady(stitch.flat(), index + 9)))}${stroke("cut", shapePath)}<path class="p-notch" d="${notches.join("")}"/>${marks}</g>`;
	});

	let svg = host.querySelector(":scope > .p-drawing");
	if (!svg) {
		svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		svg.setAttribute("class", "p-drawing");
		svg.setAttribute("aria-hidden", "true");
		host.prepend(svg);
	}
	svg.setAttribute("width", String(Math.ceil(width)));
	svg.setAttribute("height", String(Math.ceil(height)));
	const art = new URL("../../themes/tailors-chalk/art/", import.meta.url);
	const tile = (id, file, size) => `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><image href="${new URL(file, art)}" width="${size}" height="${size}"/></pattern>`;
	svg.innerHTML = `<defs>${chalk ? ["white", "blue", "pink"].map((color) => tile(`chalk-${color}`, `chalk-${color}.webp`, 213) + tile(`dust-${color}`, `dust-${color}.webp`, 213)).join("") + tile("wool", "wool.webp", 256) : '<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="p-hatching" d="M0 0V7"/></pattern>'}</defs>${drawn.join("")}`;
	done?.(pieces);
	return pieces;
}

// A piece the pointer rests on, or that holds the focus, shows its seam allowance.
export function lightPieces(host) {
	const lit = (event, on) => {
		const piece = event.target.closest?.("[data-piece]");
		host.querySelector(`.p-lit[data-for="${piece?.dataset.piece}"]`)?.classList.toggle("on", on);
	};
	for (const piece of host.querySelectorAll("[data-piece]")) {
		piece.addEventListener("pointerenter", (event) => lit(event, true));
		piece.addEventListener("pointerleave", (event) => lit(event, false));
	}
	host.addEventListener("focusin", (event) => lit(event, true));
	host.addEventListener("focusout", (event) => lit(event, false));
}

export function keepDrawn(host, options) {
	let width = 0;
	let height = 0;
	const draw = () => {
		const box = host.getBoundingClientRect();
		if (Math.abs(box.width - width) < 1 && Math.abs(box.height - height) < 1) {
			return;
		}
		width = box.width;
		height = box.height;
		drawPattern(host, options);
	};
	draw();
	let waiting;
	new ResizeObserver(() => {
		waiting ??= requestAnimationFrame(() => {
			waiting = undefined;
			draw();
		});
	}).observe(host);
	document.fonts.ready.then(() => {
		width = 0;
		draw();
	});
	lightPieces(host);
}

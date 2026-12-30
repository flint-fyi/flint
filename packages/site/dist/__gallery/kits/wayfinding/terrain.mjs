// The land the map shows: a height field where every summit is as high as its plugin has rules. Always comes out the same.
export const width = 1280;
export const height = 920;
export const cell = 2;
// The land goes on past the sheet, so that nothing odd happens at its edges.
export const beyond = 60;
export const columns = (width + 2 * beyond) / cell + 1;
export const rows = (height + 2 * beyond) / cell + 1;

export function randomizer(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

function noise(seed) {
	const random = randomizer(seed);
	const table = Uint8Array.from({ length: 512 }, () => 0);
	const order = Array.from({ length: 256 }, (_, index) => index);
	for (let index = 255; index > 0; index -= 1) {
		const other = Math.floor(random() * (index + 1));
		[order[index], order[other]] = [order[other], order[index]];
	}
	for (let index = 0; index < 512; index += 1) {
		table[index] = order[index & 255];
	}
	const slope = (hash, x, y) => {
		const angle = (hash / 256) * Math.PI * 2;
		return Math.cos(angle) * x + Math.sin(angle) * y;
	};
	const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
	return (x, y) => {
		const left = Math.floor(x);
		const top = Math.floor(y);
		const fx = x - left;
		const fy = y - top;
		const at = (dx, dy) => slope(table[table[(left + dx) & 255] + ((top + dy) & 255)], fx - dx, fy - dy);
		const u = ease(fx);
		const upper = at(0, 0) + u * (at(1, 0) - at(0, 0));
		const lower = at(0, 1) + u * (at(1, 1) - at(0, 1));
		return (upper + ease(fy) * (lower - upper)) * 1.5;
	};
}

export function layered(seed, octaves = 4) {
	const parts = Array.from({ length: octaves }, (_, index) => noise(seed + index * 101));
	return (x, y) => parts.reduce((sum, part, index) => sum + part(x * 2 ** index, y * 2 ** index) / 2 ** index, 0) / 1.6;
}

export const index = (column, row) => row * columns + column;
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const smooth = (low, high, value) => {
	const t = clamp((value - low) / (high - low), 0, 1);
	return t * t * (3 - 2 * t);
};

export function sample(field, x, y) {
	const cx = clamp((x + beyond) / cell, 0, columns - 1.001);
	const cy = clamp((y + beyond) / cell, 0, rows - 1.001);
	const left = Math.floor(cx);
	const top = Math.floor(cy);
	const fx = cx - left;
	const fy = cy - top;
	return (
		(field[index(left, top)] * (1 - fx) + field[index(left + 1, top)] * fx) * (1 - fy) +
		(field[index(left, top + 1)] * (1 - fx) + field[index(left + 1, top + 1)] * fx) * fy
	);
}

function blur(field, passes) {
	let current = field;
	for (let pass = 0; pass < passes; pass += 1) {
		const next = new Float32Array(field.length);
		for (let row = 0; row < rows; row += 1) {
			for (let column = 0; column < columns; column += 1) {
				let sum = 0;
				let weight = 0;
				for (let dy = -1; dy <= 1; dy += 1) {
					for (let dx = -1; dx <= 1; dx += 1) {
						const c = column + dx;
						const r = row + dy;
						if (c >= 0 && r >= 0 && c < columns && r < rows) {
							const w = (2 - Math.abs(dx)) * (2 - Math.abs(dy));
							sum += current[index(c, r)] * w;
							weight += w;
						}
					}
				}
				next[index(column, row)] = sum / weight;
			}
		}
		current = next;
	}
	return current;
}

function distance(inside) {
	const far = 1e6;
	const result = Float32Array.from(inside, (is) => (is ? 0 : far));
	const relax = (column, row, dx, dy, step) => {
		const c = column + dx;
		const r = row + dy;
		if (c >= 0 && r >= 0 && c < columns && r < rows) {
			result[index(column, row)] = Math.min(result[index(column, row)], result[index(c, r)] + step * cell);
		}
	};
	for (let row = 0; row < rows; row += 1) {
		for (let column = 0; column < columns; column += 1) {
			relax(column, row, -1, 0, 1);
			relax(column, row, 0, -1, 1);
			relax(column, row, -1, -1, 1.414);
			relax(column, row, 1, -1, 1.414);
		}
	}
	for (let row = rows - 1; row >= 0; row -= 1) {
		for (let column = columns - 1; column >= 0; column -= 1) {
			relax(column, row, 1, 0, 1);
			relax(column, row, 0, 1, 1);
			relax(column, row, 1, 1, 1.414);
			relax(column, row, -1, 1, 1.414);
		}
	}
	return result;
}

// Raindrops that carry soil downhill, which is what gives slopes their gullies and spurs.
function erode(field, frozen, { drops, scale, seed }) {
	const random = randomizer(seed);
	const reach = 2;
	const brush = [];
	for (let dy = -reach; dy <= reach; dy += 1) {
		for (let dx = -reach; dx <= reach; dx += 1) {
			const w = reach + 0.5 - Math.hypot(dx, dy);
			if (w > 0) {
				brush.push([dx, dy, w]);
			}
		}
	}
	const total = brush.reduce((sum, [, , w]) => sum + w, 0);
	for (let drop = 0; drop < drops; drop += 1) {
		let x = 2 + random() * (columns - 5);
		let y = 2 + random() * (rows - 5);
		if (field[index(Math.floor(x), Math.floor(y))] < 4) {
			continue;
		}
		let dirX = 0;
		let dirY = 0;
		let speed = 1;
		let water = 1;
		let soil = 0;
		for (let life = 0; life < 70; life += 1) {
			const left = Math.floor(x);
			const top = Math.floor(y);
			const fx = x - left;
			const fy = y - top;
			const at = index(left, top);
			const a = field[at];
			const b = field[at + 1];
			const c = field[at + columns];
			const d = field[at + columns + 1];
			const gx = ((b - a) * (1 - fy) + (d - c) * fy) * scale;
			const gy = ((c - a) * (1 - fx) + (d - b) * fx) * scale;
			const here = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
			dirX = dirX * 0.08 - gx * 0.92;
			dirY = dirY * 0.08 - gy * 0.92;
			const length = Math.hypot(dirX, dirY);
			if (length < 1e-7) {
				break;
			}
			dirX /= length;
			dirY /= length;
			x += dirX;
			y += dirY;
			if (x < 3 || y < 3 || x > columns - 4 || y > rows - 4 || frozen[index(Math.floor(x), Math.floor(y))]) {
				break;
			}
			const nl = Math.floor(x);
			const nt = Math.floor(y);
			const nx = x - nl;
			const ny = y - nt;
			const na = index(nl, nt);
			const there = (field[na] * (1 - nx) + field[na + 1] * nx) * (1 - ny) + (field[na + columns] * (1 - nx) + field[na + columns + 1] * nx) * ny;
			const change = (there - here) * scale;
			const capacity = Math.max(-change * speed * water * 5, 0.008);
			if (soil > capacity || change > 0) {
				const drops = change > 0 ? Math.min(change, soil) : (soil - capacity) * 0.3;
				soil -= drops;
				field[at] += (drops * (1 - fx) * (1 - fy)) / scale;
				field[at + 1] += (drops * fx * (1 - fy)) / scale;
				field[at + columns] += (drops * (1 - fx) * fy) / scale;
				field[at + columns + 1] += (drops * fx * fy) / scale;
			} else {
				const takes = Math.min((capacity - soil) * 0.3, -change);
				for (const [dx, dy, w] of brush) {
					field[at + dx + dy * columns] -= ((takes * w) / total) / scale;
				}
				soil += takes;
			}
			speed = Math.sqrt(Math.max(0, speed * speed - change * 4));
			water *= 0.985;
		}
	}
}

// Where the words go on the homepage. The lake is made around them, so nothing has to be cleared away behind the headline.
function lakeAt(x, y, warp, fine) {
	const wx = x + warp(x / 150 + 2, y / 150 + 5) * 52 + fine(x / 38, y / 38) * 9;
	const wy = y + warp(x / 150 + 40, y / 150 + 9) * 46 + fine(x / 38 + 7, y / 38 + 3) * 9;
	const blob = (cx, cy, rx, ry, power) => 1 - (Math.abs((wx - cx) / rx) ** power + Math.abs((wy - cy) / ry) ** power) ** (1 / power);
	return Math.max(
		blob(396, 312, 384, 254, 2.7),
		blob(130, 210, 100, 74, 2) * 0.5,
		blob(706, 330, 104, 232, 2.2) * 0.7,
		blob(720, 160, 60, 66, 2) * 0.5,
		blob(150, 556, 92, 84, 2) * 0.5,
		blob(596, 566, 112, 74, 2) * 0.5,
	);
}

export function terrain(hills) {
	const warp = layered(11, 3);
	const fine = layered(47, 3);
	const roll = layered(83, 4);
	const ridges = layered(131, 4);
	const lake = new Uint8Array(columns * rows);
	const place = (visit) => {
		for (let row = 0; row < rows; row += 1) {
			for (let column = 0; column < columns; column += 1) {
				visit(index(column, row), column * cell - beyond, row * cell - beyond);
			}
		}
	};
	const depthOf = new Float32Array(columns * rows);
	place((at, x, y) => {
		depthOf[at] = lakeAt(x, y, warp, fine);
		lake[at] = depthOf[at] > 0 ? 1 : 0;
	});
	const fromShore = distance(lake);
	const fromLand = distance(Uint8Array.from(lake, (is) => (is ? 0 : 1)));

	const big = hills.filter(({ count }) => count >= 10);
	const small = hills.filter(({ count }) => count < 10);
	const field = new Float32Array(columns * rows);
	const owner = new Int8Array(columns * rows).fill(-1);
	place((at, x, y) => {
		if (lake[at]) {
			field[at] = -0.35 - Math.min(20, fromLand[at] * 0.22);
			return;
		}
		const away = fromShore[at];
		let value = 0.6 + 2.6 * (1 - Math.exp(-away / 60)) + roll(x / 120, y / 120) * 1.7 * smooth(4, 60, away);
		let hill = 0;
		for (const [number, { arms = [], count, radius, x: cx, y: cy }] of big.entries()) {
			const wx = x + warp(x / 90 + 5, y / 90) * Math.max(radius * 0.16, 26) + fine(x / 40, y / 40 + 9) * radius * 0.03;
			const wy = y + warp(x / 90, y / 90 + 17) * Math.max(radius * 0.16, 26) + fine(x / 40 + 31, y / 40) * radius * 0.03;
			const shape = (near, sharp) => (near >= 1 ? 0 : sharp ? (1 - near) ** 1.35 : (1 - near ** 2) ** 1.3);
			let top = shape(Math.hypot(wx - cx, wy - cy) / radius, count > 80);
			// Ridges run out from the summit, each falling to the height given at its far end.
			for (const [ax, ay, end, breadth] of arms) {
				const length2 = (ax - cx) ** 2 + (ay - cy) ** 2;
				const t = clamp(((wx - cx) * (ax - cx) + (wy - cy) * (ay - cy)) / length2, 0, 1);
				const off = Math.hypot(wx - cx - t * (ax - cx), wy - cy - t * (ay - cy));
				const crest = 1 - (1 - end) * t ** 0.8;
				const saddle = 1 - 0.1 * Math.sin(t * Math.PI * 2.5) ** 2 * smooth(0, 0.3, t);
				const arm = crest * saddle * shape(off / (radius * (1 - t) + breadth * t), true);
				const blend = 0.06 * smooth(0, 0.2, Math.max(top, arm)) + 1e-6;
				top = Math.max(top, arm) + Math.max(0, blend - Math.abs(top - arm)) ** 2 / (4 * blend);
			}
			const rough = count > 40 ? ridges(x / 60 + cx, y / 60 + cy) * 0.16 * smooth(0, 0.2, top) * smooth(1, 0.75, top) : 0;
			const rise = (count - 4) * Math.max(0, top * (1 + rough));
			if (rise > hill) {
				hill = rise;
				owner[at] = number;
			}
		}
		value += hill;
		// The shore stays at the water's level.
		field[at] = 0.35 + (value - 0.35) * smooth(0, 16, away) ** 0.7;
	});
	const before = Float32Array.from(field);
	erode(field, lake, { drops: 160_000, scale: 1 / 120, seed: 5 });
	// Cut as deep as the water likes, but the plains don't fill up with what it carries.
	place((at) => {
		field[at] = Math.min(field[at], before[at] * 1.06 + 0.5);
	});
	const land = blur(field, 1);
	place((at) => {
		land[at] = lake[at] ? Math.min(-0.2, field[at]) : Math.max(0.3, land[at]);
	});

	// Islands, too small for a contour of their own.
	const outline = layered(211, 3);
	for (const { count, x: cx, y: cy } of small) {
		const radius = count ? 9 + count * 3.2 : 7;
		place((at, x, y) => {
			const away = Math.hypot(x - cx, y - cy) / (radius * (1 + outline(x / 16 + cx, y / 16 + cy) * 0.55));
			if (away < 1 && count) {
				land[at] = Math.max(land[at], count * (1 - away ** 2) ** 0.8);
			}
		});
	}

	// After the rain, each summit goes back to exactly its height.
	for (const hill of hills) {
		if (!hill.count) {
			continue;
		}
		const search = hill.count >= 10 ? Math.min(34, hill.radius * 0.2) : 8;
		let best = -Infinity;
		place((at, x, y) => {
			if (Math.hypot(x - hill.x, y - hill.y) < search && y >= 26 && land[at] > best) {
				best = land[at];
				hill.top = [x, y];
			}
		});
		const [tx, ty] = hill.top;
		const spread = hill.count >= 10 ? hill.radius * 0.95 : 26;
		const missing = hill.count - best;
		place((at, x, y) => {
			const away = Math.hypot(x - tx, y - ty);
			if (away < spread && land[at] > 0) {
				land[at] = Math.max(0.3, land[at] + missing * (land[at] / best) * (1 - smooth(0, 1, away / spread)));
			}
		});
	}
	// Nothing is as high as the summit it belongs to.
	place((at, x, y) => {
		const { count, top } = big[owner[at]] ?? { count: 7, top: [-1e4, 0] };
		const limit = count * (0.99 - 0.1 * smooth(4, 30, Math.hypot(x - top[0], y - top[1])));
		if (land[at] > limit && Math.hypot(x - top[0], y - top[1]) > 3) {
			land[at] = limit;
		}
	});
	return { fromLand, land, lake };
}

// Every line where the field crosses a level, joined end to end.
export function contour(field, level) {
	const segments = new Map();
	const link = (from, to) => {
		for (const [a, b] of [[from, to], [to, from]]) {
			const list = segments.get(a);
			if (list) {
				list.push(b);
			} else {
				segments.set(a, [b]);
			}
		}
	};
	const total = columns * rows;
	const point = (key) => {
		const vertical = key >= total;
		const at = vertical ? key - total : key;
		const other = vertical ? at + columns : at + 1;
		const t = clamp((level - field[at]) / (field[other] - field[at] || 1e-9), 0.02, 0.98);
		const column = at % columns;
		const row = Math.floor(at / columns);
		return vertical ? [column * cell - beyond, (row + t) * cell - beyond] : [(column + t) * cell - beyond, row * cell - beyond];
	};
	for (let row = 0; row < rows - 1; row += 1) {
		for (let column = 0; column < columns - 1; column += 1) {
			const at = index(column, row);
			const a = field[at] >= level;
			const b = field[at + 1] >= level;
			const c = field[at + columns + 1] >= level;
			const d = field[at + columns] >= level;
			const kind = (a ? 8 : 0) + (b ? 4 : 0) + (c ? 2 : 0) + (d ? 1 : 0);
			if (kind === 0 || kind === 15) {
				continue;
			}
			const top = at;
			const right = total + at + 1;
			const bottom = at + columns;
			const left = total + at;
			const pairs = { 1: [left, bottom], 2: [bottom, right], 3: [left, right], 4: [top, right], 5: [left, top, bottom, right], 6: [top, bottom], 7: [left, top], 8: [left, top], 9: [top, bottom], 10: [top, right, left, bottom], 11: [top, right], 12: [left, right], 13: [bottom, right], 14: [left, bottom] }[kind];
			for (let pair = 0; pair < pairs.length; pair += 2) {
				link(pairs[pair], pairs[pair + 1]);
			}
		}
	}
	const lines = [];
	const seen = new Set();
	const walk = (start) => {
		const line = [start];
		seen.add(start);
		for (let current = start; ; ) {
			const next = segments.get(current).find((key) => !seen.has(key));
			if (next === undefined) {
				const closed = line.length > 2 && segments.get(current).includes(start);
				return { closed, points: line.map(point) };
			}
			seen.add(next);
			line.push(next);
			current = next;
		}
	};
	for (const [key, links] of segments) {
		if (links.length === 1 && !seen.has(key)) {
			lines.push(walk(key));
		}
	}
	for (const key of segments.keys()) {
		if (!seen.has(key)) {
			lines.push(walk(key));
		}
	}
	return lines;
}

// Knaps a stone: takes flakes off a blank, one after another, and keeps every scar.
// Works in Node and in a page, and always gives the same stone for the same seed.
// The stone is 1 tall, from its tip at y = 0 to its butt at y = 1, with x across and z toward you.

export function seeded(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

const cell = (x, y, z) => {
	let value = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
	value = Math.imul(value ^ (value >>> 13), 1274126177);
	return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
export const step = (from, to, value) => smooth(Math.min(1, Math.max(0, (value - from) / (to - from))));

// From -1 to 1
export function noise(x, y, z = 0) {
	const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
	const [u, v, w] = [smooth(x - i), smooth(y - j), smooth(z - k)];
	const row = (b, c) => cell(i, j + b, k + c) * (1 - u) + cell(i + 1, j + b, k + c) * u;
	const near = row(0, 0) * (1 - v) + row(1, 0) * v;
	return (w ? near * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w : near) * 2 - 1;
}

// A smooth line through [y, value] points
function through(points) {
	return (y) => {
		if (y <= points[0][0]) {
			return points[0][1];
		}
		for (let at = 1; at < points.length; at += 1) {
			const [y1, b] = points[at];
			if (y <= y1) {
				const [y0, a] = points[at - 1];
				const span = y1 - y0;
				const [yBefore, before] = points[at - 2] ?? [y0 - span, 2 * a - b];
				const [yAfter, after] = points[at + 1] ?? [y1 + span, 2 * b - a];
				const [m0, m1] = [((b - before) / (y1 - yBefore)) * span, ((after - a) / (yAfter - y0)) * span];
				const t = (y - y0) / span;
				return Math.max(0, a + t * (m0 + t * (3 * (b - a) - 2 * m0 - m1 + t * (2 * (a - b) + m0 + m1))));
			}
		}
		return points.at(-1)[1];
	};
}

// Where to stop: rounds off a half-width at the tip and the butt
const rounded = (width, tip, butt) => (y) => {
	const round = (distance, size) => (size ? Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, distance / size)) ** 2)) : 1);
	return y <= 0 || y >= 1 ? 0 : width(y) * round(y, tip) * round(1 - y, butt);
};

const fields = 14;

/*
shape: left and right half-widths, as [y, x] points, with how round the ends are
thick: half-thickness down the length, as [y, z] points, for the front and the back
passes: groups of flakes, largest first
*/
export function knap({ butt = 0.12, crust = [], edge = 0.002, flat = 2.2, left, passes, right = left, ripple = 1, seed, sides, thick, tip = 0.03, trim = 0.013, warp = 0.006 }) {
	const random = seeded(seed);
	const between = (low, high) => low + (high - low) * random();
	const [halfLeft, halfRight] = [left, right].map((points) => rounded(through(points), tip, butt));
	const thickness = [thick, sides?.back ?? thick].map((points) => through(points));
	const offset = random() * 100;

	// The outline, from the tip down the right side and back up the left
	const outline = [];
	const rows = 400;
	for (let at = 0; at <= rows; at += 1) {
		const y = (1 - Math.cos((at / rows) * Math.PI)) / 2;
		outline.push([halfRight(y), y]);
	}
	for (let at = rows; at >= 0; at -= 1) {
		const y = (1 - Math.cos((at / rows) * Math.PI)) / 2;
		outline.push([-halfLeft(y), y]);
	}
	const lengths = [0];
	for (let at = 1; at < outline.length; at += 1) {
		lengths.push(lengths[at - 1] + Math.hypot(outline[at][0] - outline[at - 1][0], outline[at][1] - outline[at - 1][1]));
	}
	const around = lengths.at(-1);
	const pointAt = (distance) => {
		const wanted = ((distance % around) + around) % around;
		let at = 1;
		while (at < lengths.length - 1 && lengths[at] < wanted) {
			at += 1;
		}
		const part = (wanted - lengths[at - 1]) / (lengths[at] - lengths[at - 1] || 1);
		const [a, b] = [outline[at - 1], outline[at]];
		// The direction comes from further apart, so a corner doesn't turn it.
		const [from, to] = [outline[Math.max(0, at - 9)], outline[Math.min(outline.length - 1, at + 8)]];
		const along = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
		return { inward: [-(to[1] - from[1]) / along, (to[0] - from[0]) / along], x: a[0] + (b[0] - a[0]) * part, y: a[1] + (b[1] - a[1]) * part };
	};

	const blank = (face, x, y) => {
		const [l, r] = [halfLeft(y), halfRight(y)];
		const middle = (r - l) / 2;
		const half = (l + r) / 2;
		const t = half ? Math.min(1.6, Math.abs((x - middle) / half)) : 1.6;
		const ends = Math.min(1, Math.sqrt(Math.max(0, Math.min(y / (tip * 2.5 + 0.02), (1 - y) / (butt + 0.02)))));
		return thickness[face](y) * ends * (1 - t ** flat);
	};
	// Last of all, the edge is rubbed even, a little inside where the flakes were struck.
	const rubbed = (x, y) => {
		const [l, r] = [halfLeft(y), halfRight(y)];
		const half = (l + r) / 2;
		if (!half) {
			return -1;
		}
		const wave = trim * (1 + 0.45 * noise(x * 12 + offset, y * 12) + 0.3 * noise(x * 31, y * 31 + offset));
		// How far to the outline, allowing for how it slopes
		const lean = (halfLeft(y + 0.002) + halfRight(y + 0.002) - halfLeft(y - 0.002) - halfRight(y - 0.002)) / 0.008;
		return ((half - Math.abs(x - (r - l) / 2)) / Math.hypot(1, lean) - wave) * 1.5;
	};
	// The stone's skin: a rough block a little larger than the tool
	const patches = [];
	const skin = (face, x, y) => {
		let lowest = 9;
		for (const patch of patches) {
			if (patch.face === face) {
				const [dx, dy] = [(x - patch.x) * patch.narrow, y - patch.y];
				lowest = Math.min(lowest, blank(face, x, y) * patch.above + (dx * dx + dy * dy) * patch.round + noise(x * 9 + offset, y * 9) * 0.007 + noise(x * 24, y * 24 + offset) * 0.003);
			}
		}
		return lowest;
	};

	const faces = [0, 1].map(() => ({ count: 0, data: new Float64Array(0), scars: [] }));
	const warpX = (x, y) => x + warp * (noise(x * 7 + offset, y * 7) + 0.45 * noise(x * 19, y * 19 + offset));
	const warpY = (x, y) => y + warp * (noise(x * 7, y * 7 - offset) + 0.45 * noise(x * 19 - offset, y * 19));

	function height(data, at, x, y) {
		const dx = x - data[at];
		const dy = y - data[at + 1];
		const u = dx * data[at + 2] + dy * data[at + 3];
		const v = dy * data[at + 2] - dx * data[at + 3];
		const t = u / data[at + 4];
		if (t < 0) {
			// Behind where it was struck, the flake was never attached.
			return data[at + 6] - data[at + 7] * t * 2 + data[at + 10] * (v / data[at + 5]) ** 2;
		}
		const wide = data[at + 5] * (0.6 + 0.4 * Math.min(1, t * 1.6));
		const bulb = (t - 0.2) / 0.14;
		const across = v / wide;
		return data[at + 6] + data[at + 7] * (t + data[at + 8] * (t * t - t)) - (bulb * bulb < 9 ? data[at + 9] * Math.exp(-bulb * bulb) : 0) + data[at + 10] * across * across;
	}
	// Rings spread out from where the flake was struck, further apart as they go.
	function rings(data, at, x, y) {
		const dx = x - data[at];
		const dy = y - data[at + 1];
		const u = dx * data[at + 2] + dy * data[at + 3];
		const v = dy * data[at + 2] - dx * data[at + 3];
		const away = Math.sqrt(u * u + v * v * data[at + 13]);
		return { away: away / data[at + 4], phase: data[at + 11] * Math.pow(away / data[at + 4], 0.82) + data[at + 12] };
	}
	const rippleHeight = (data, at, x, y) => {
		const { away, phase } = rings(data, at, x, y);
		const turn = phase * Math.PI * 2;
		const own = data[at + 12];
		// Some rings are strong, most are faint, and none is even all the way across.
		const strength = 0.25 + 1.5 * Math.max(0, noise(phase * 0.8, own * 90)) ** 1.5 + 0.35 * noise(x * 14 + own * 50, y * 14);
		return ripple * (0.5 + own) * Math.sqrt(data[at + 4]) * 0.0011 * step(0.08, 0.6, away) * strength * (Math.sin(turn + 0.6 * Math.sin(turn)) + 0.3 * Math.sin(turn * 2.7 + 1));
	};

	// The two lowest surfaces at a point, and which scars they are. -1 is the blank, -2 the crust.
	const found = { first: 0, firstId: 0, second: 0, secondId: 0 };
	function look(face, x, y, detailed = false) {
		const { count, data } = faces[face];
		const [wx, wy] = [warpX(x, y), warpY(x, y)];
		let first = blank(face, x, y);
		let firstId = -1;
		let second = 9;
		let secondId = -3;
		const outer = skin(face, x, y);
		if (outer < first) {
			second = first;
			secondId = firstId;
			first = outer;
			firstId = -2;
		} else {
			second = outer;
			secondId = -2;
		}
		for (let index = 0; index < count; index += 1) {
			const at = index * fields;
			let z = height(data, at, wx, wy);
			if (detailed && z < second + 0.01) {
				z += rippleHeight(data, at, wx, wy);
			}
			if (z < first) {
				second = first;
				secondId = firstId;
				first = z;
				firstId = index;
			} else if (z < second) {
				second = z;
				secondId = index;
			}
		}
		if (detailed) {
			const even = rubbed(wx, wy);
			if (even < first) {
				first = even;
				firstId = -1;
			}
		}
		found.first = first;
		found.firstId = firstId;
		found.second = second;
		found.secondId = secondId;
		return found;
	}

	// The edge isn't flat: it weaves from one face toward the other.
	const edgeAt = (point) => {
		// Where the stone's edge is by now, coming in from the outline
		const { inward: [dx, dy], x, y } = point;
		for (let far = -0.004; far < 0.08; far += 0.002) {
			const front = look(0, x + dx * far, y + dy * far).first;
			if (front + look(1, x + dx * far, y + dy * far).first > 0) {
				return { ...point, x: x + dx * far, y: y + dy * far, z: front };
			}
		}
	};
	const weave = (distance) => edge * (noise(distance * 9 + offset, 3));
	// How far it is across the tool, from a point on the edge
	const inside = (x, y) => y > 0 && y < 1 && x < halfRight(y) && x > -halfLeft(y);
	const acrossFrom = (x, y, [dx, dy]) => {
		let far = 0.012;
		while (far < 1 && inside(x + dx * far, y + dy * far)) {
			far += 0.01;
		}
		return far;
	};
	const strike = (face, distance, { bulb = 0.12, deep = 0.45, drop = 0.002, long: wanted, reach = [0.5, 0.8], rise = [0.25, 0.5], spread = 0.3, toward, wide: ratio }) => {
		const point = edgeAt(pointAt(distance));
		if (!point) {
			return;
		}
		const { inward, x, y, z } = point;
		// Flakes run in from the edge, leaning toward the middle of the tool.
		const lean = between(-spread, spread) + (toward ?? 0);
		const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
		const direction = [inward[0] * cos - inward[1] * sin, inward[0] * sin + inward[1] * cos];
		const size = faces[face];
		const long = Math.min(wanted, acrossFrom(x + direction[0] * 0.01, y + direction[1] * 0.01, direction) * between(...reach));
		const wide = long * ratio;
		const [ex, ey] = [x + direction[0] * long, y + direction[1] * long];
		const start = (face ? -z : z) + (face ? -1 : 1) * weave(distance) - drop * between(0.4, 1.2);
		const end = Math.max(start + 0.004, look(face, ex, ey).first - 0.001);
		const next = new Float64Array(size.data.length + fields);
		next.set(size.data);
		next.set([x - direction[0] * 0.004, y - direction[1] * 0.004, direction[0], direction[1], long, wide / 2, start, end - start, between(...rise), (end - start) * bulb * between(0.6, 1.4), Math.max(0.0015, (end - start) * deep), Math.max(3, 5 + long * between(16, 26)), random(), between(0.75, 1.5)], size.data.length);
		size.data = next;
		size.scars.push({ direction, long, wide, x, y });
		size.count += 1;
	};

	for (const pass of passes) {
		for (const face of pass.faces ?? [0, 1]) {
			const [from, to] = pass.along ?? [0, 1];
			const starts = [];
			for (let at = 0; at < pass.count; at += 1) {
				starts.push(from + ((at + 0.5 + between(-0.35, 0.35) + (face ? 0.5 : 0)) / pass.count) * (to - from));
			}
			// Shuffled, so neighbors cut into each other both ways
			for (let at = starts.length - 1; at > 0; at -= 1) {
				const other = Math.floor(random() * (at + 1));
				[starts[at], starts[other]] = [starts[other], starts[at]];
			}
			for (const start of starts) {
				if (random() < (pass.skip ?? 0)) {
					continue;
				}
				strike(face, start * around, { ...pass, long: between(...pass.long), wide: between(...pass.wide) });
			}
		}
	}

	// What was never struck off keeps its crust. Set last, so there's some left wherever it's wanted.
	for (const { deep, face, narrow = 1, round, x, y } of crust) {
		const above = (look(face, x, y).first - deep) / blank(face, x, y);
		patches.push({ above, face, narrow, round, x, y });
	}

	return { blank, faces, halfLeft, halfRight, look, offset, outline, rubbed: (x, y) => rubbed(warpX(x, y), warpY(x, y)), rings: (face, id, x, y) => rings(faces[face].data, id * fields, warpX(x, y), warpY(x, y)), skin, struck: (face, id) => faces[face].scars[id] };
}

// Draws a knapped stone the way archaeologists do: an outline, the ridges between scars, rings on each scar's shaded side, and dots for crust.
// Works in Node and in a page. Gives back how much ink is on each pixel, from 0 to 255, so the page picks the color.
import { noise, step } from "./knap.mjs";

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const speckle = (a, b) => {
	let value = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
	value = Math.imul(value ^ (value >>> 13), 1274126177);
	return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
};

// Both faces as grids: how high, which scar, how far to the next one, and which ring
function survey(stone, tall, margin) {
	const reach = Math.max(...stone.outline.map(([x]) => Math.abs(x)));
	const width = Math.ceil(reach * 2 * tall + margin * 2);
	const height = Math.ceil(tall + margin * 2);
	const across = (i) => (i - width / 2 + 0.5) / tall;
	const down = (j) => (j - margin + 0.5) / tall;
	const faces = [0, 1].map((face) => {
		const grid = { gap: new Float32Array(width * height), id: new Int16Array(width * height), ring: new Float32Array(width * height), z: new Float32Array(width * height) };
		for (let j = 0; j < height; j += 1) {
			for (let i = 0; i < width; i += 1) {
				const k = j * width + i;
				const [x, y] = [across(i), down(j)];
				const { first, firstId, second } = stone.look(face, x, y);
				grid.z[k] = first;
				grid.id[k] = firstId;
				grid.gap[k] = second - first;
				grid.ring[k] = firstId >= 0 && first > -0.02 ? stone.rings(face, firstId, x, y).phase : 0;
			}
		}
		return grid;
	});
	const edge = new Float32Array(width * height);
	for (let j = 0; j < height; j += 1) {
		for (let i = 0; i < width; i += 1) {
			const k = j * width + i;
			edge[k] = Math.max(-0.025, Math.min(faces[0].z[k] + faces[1].z[k], stone.rubbed(across(i), down(j)) * 1.3));
		}
	}
	return { edge, faces, height, margin, tall, width };
}

// How much a value changes from one pixel to the next, among pixels of the same scar
function change(values, same, k, i, j, width, height) {
	let [dx, dy] = [0, 0];
	if (i > 0 && same(k - 1)) {
		dx = Math.abs(values[k] - values[k - 1]);
	}
	if (i < width - 1 && same(k + 1)) {
		dx = Math.max(dx, Math.abs(values[k + 1] - values[k]));
	}
	if (j > 0 && same(k - width)) {
		dy = Math.abs(values[k] - values[k - width]);
	}
	if (j < height - 1 && same(k + width)) {
		dy = Math.max(dy, Math.abs(values[k + width] - values[k]));
	}
	return Math.hypot(dx, dy) || 1e-9;
}

function shade(grid, { height, night, pen, seed, soft, width }) {
	const { edge, gap, id, nx, ny, nz, ring, scale, seam } = grid;
	const ink = new Uint8ClampedArray(width * height);
	const all = () => true;
	for (let j = 0; j < height; j += 1) {
		for (let i = 0; i < width; i += 1) {
			const k = j * width + i;
			if (edge[k] <= -0.02) {
				continue;
			}
			// A pen's pressure is never quite even.
			const hand = 1 + 0.28 * noise(i / 23 + seed, j / 23) + 0.15 * noise(i / 6, j / 6 + seed);
			const lit = clamp(-0.56 * nx[k] - 0.58 * ny[k] + 0.6 * nz[k]);
			// By day the ink is the shadow. By night it's the light.
			const tone = night ? step(0.6, 1, lit) : step(0.7, 0.12, lit) * (soft ?? 1);
			const outside = edge[k] / change(edge, all, k, i, j, width, height);
			let amount = clamp(pen * (night ? 1.05 : 1.25 + 0.5 * step(0.6, 0.1, lit)) * hand - Math.abs(outside - pen) + 0.5);
			// Seen from the side, the tool's edge is one clean line down the middle.
			const joined = seam ? Math.abs(i - seam[j]) : 9e9;
			if (outside > 0 && joined < pen * 3.2) {
				amount = Math.max(amount, clamp(pen * 0.8 * hand - joined + 0.5));
			} else if (outside > 0) {
				const own = id[k];
				const same = (other) => id[other] === own;
				const ridge = gap[k] / change(gap, same, k, i, j, width, height);
				amount = Math.max(amount, clamp(pen * (0.42 + 0.3 * tone) * hand - ridge + 0.5));
				if (own >= 0) {
					const phase = ring[k] * scale[own];
					const nearest = Math.round(phase);
					const away = Math.abs(phase - nearest) / (change(ring, same, k, i, j, width, height) * scale[own]);
					const apart = 1 / (change(ring, same, k, i, j, width, height) * scale[own]);
					const luck = speckle(nearest + own * 131, seed * 977);
					const strength = clamp(tone * (0.75 + 0.75 * luck) - 0.3 * luck + 0.12 * noise(i / 17 + nearest * 3, j / 17)) * step(pen * 1.6, pen * 4.5, apart);
					const thin = pen * 1.05 * strength * hand;
					amount = Math.max(amount, strength > 0.06 ? clamp(thin - away + 0.5) * clamp(thin * 2.4) : 0);
				} else if (own === -2) {
					// Crust is dots, thicker where it's shaded.
					const size = pen * 3.6;
					const [a, b] = [Math.floor(i / size), Math.floor(j / size)];
					const wanted = 0.45 + 0.6 * tone;
					for (let v = b - 1; v <= b + 1; v += 1) {
						for (let u = a - 1; u <= a + 1; u += 1) {
							if (speckle(u * 3 + 1, v * 5 + seed) < wanted) {
								const [px, py] = [(u + 0.15 + 0.7 * speckle(u + seed, v)) * size, (v + 0.15 + 0.7 * speckle(u, v + seed + 50)) * size];
								amount = Math.max(amount, clamp(pen * (0.55 + 0.5 * speckle(v, u)) - Math.hypot(i - px, j - py) + 0.5));
							}
						}
					}
				}
			}
			ink[k] = amount * 255;
		}
	}
	return { height, ink, width };
}

// How many rings to draw for each of a scar's own, so they're as close as a pen would put them
const ringScale = (stone, face, tall, spacing) =>
	stone.faces[face].scars.map(({ direction: [dx, dy], long, x, y }, own) => {
		const [a, b] = [0.35, 0.75].map((t) => stone.rings(face, own, x + dx * long * t, y + dy * long * t).phase);
		return Math.max(1, Math.round((long * 0.4 * tall) / spacing / (b - a || 1)));
	});

function slopes(z, width, height, tall) {
	const [nx, ny, nz] = [0, 0, 0].map(() => new Float32Array(width * height));
	for (let j = 1; j < height - 1; j += 1) {
		for (let i = 1; i < width - 1; i += 1) {
			const k = j * width + i;
			const dx = (-(z[k + 1] - z[k - 1]) * tall) / 2;
			const dy = (-(z[k + width] - z[k - width]) * tall) / 2;
			const size = Math.hypot(dx, dy, 1);
			nx[k] = dx / size;
			ny[k] = dy / size;
			nz[k] = 1 / size;
		}
	}
	return { nx, ny, nz };
}

function mirrored(grid, width, height) {
	const flip = (values, sign = 1) => {
		const result = new values.constructor(values.length);
		for (let j = 0; j < height; j += 1) {
			for (let i = 0; i < width; i += 1) {
				result[j * width + i] = sign * values[j * width + width - 1 - i];
			}
		}
		return result;
	};
	return { ...grid, edge: flip(grid.edge), gap: flip(grid.gap), id: flip(grid.id), nx: flip(grid.nx, -1), ny: flip(grid.ny), nz: flip(grid.nz), ring: flip(grid.ring) };
}

function flat({ edge, faces, height, tall, width }, stone, options, face) {
	const grid = { edge, ...faces[face], ...slopes(faces[face].z, width, height, tall), scale: ringScale(stone, face, tall, options.spacing) };
	return shade(face ? mirrored(grid, width, height) : grid, { ...options, height, width });
}

const views = {
	back: (map, stone, options) => flat(map, stone, options, 1),
	front: (map, stone, options) => flat(map, stone, options, 0),
	// From the right: the nearest stone behind each point
	side({ edge, faces, height, margin, tall, width }, stone, options) {
		let deepest = 0;
		for (let k = 0; k < width * height; k += 1) {
			if (edge[k] > 0) {
				deepest = Math.max(deepest, faces[0].z[k], faces[1].z[k]);
			}
		}
		const wide = Math.ceil(deepest * 2 * tall + margin * 2);
		const make = () => new Float32Array(wide * height);
		const grid = { edge: make().fill(-1), gap: make(), id: new Int16Array(wide * height).fill(-9), nx: make(), ny: make(), nz: make(), ring: make(), scale: [] };
		const normals = faces.map(({ z }) => slopes(z, width, height, tall));
		for (const face of [0, 1]) {
			ringScale(stone, face, tall, options.spacing).forEach((scale, at) => {
				grid.scale[at + face * 1000] = scale;
			});
		}
		for (let j = 0; j < height; j += 1) {
			for (let i = 0; i < wide; i += 1) {
				const z = (wide / 2 - i - 0.5) / tall;
				const k = j * wide + i;
				let most = -0.025;
				let hit = false;
				let before = -1;
				for (let a = width - 1; a >= 0; a -= 1) {
					const from = j * width + a;
					if (edge[from] <= 0) {
						before = -1;
						continue;
					}
					const [front, back] = [faces[0].z[from] - z, faces[1].z[from] + z];
					const room = Math.min(front, back);
					most = Math.max(most, room);
					if (room > 0 && !hit) {
						hit = true;
						const face = front < back ? 0 : 1;
						// The surface crosses this line of sight somewhere between this column and the last.
						const x = (a - width / 2 + 0.5 + Math.min(1, room / (room - Math.min(before, 0) || 1))) / tall;
						const y = (j - margin + 0.5) / tall;
						const { first, firstId, second } = stone.look(face, x, y);
						grid.gap[k] = second - first;
						grid.id[k] = firstId >= 0 ? firstId + face * 1000 : firstId;
						grid.ring[k] = firstId >= 0 ? stone.rings(face, firstId, x, y).phase : 0;
						const normal = normals[face];
						// Turned, so that what faced right now faces you
						grid.nx[k] = (face ? 1 : -1) * normal.nz[from];
						grid.ny[k] = normal.ny[from];
						grid.nz[k] = Math.max(0, normal.nx[from]);
					}
					before = room;
				}
				grid.edge[k] = most;
			}
		}
		const ridge = new Float32Array(height).fill(wide / 2);
		for (let j = 0; j < height; j += 1) {
			for (let a = width - 1; a >= 0; a -= 1) {
				const from = j * width + a;
				if (edge[from] > 0) {
					ridge[j] = wide / 2 - ((faces[0].z[from] - faces[1].z[from]) / 2) * tall;
					break;
				}
			}
		}
		const near = Math.max(2, Math.round(options.pen * 3));
		grid.seam = ridge.map((_, j) => {
			const around = ridge.subarray(Math.max(0, j - near), j + near + 1);
			return around.reduce((sum, value) => sum + value, 0) / around.length;
		});
		return shade(grid, { ...options, height, soft: 0.7, width: wide });
	},
};

// A slice through the stone, filled with even lines
function section({ edge, faces, margin, tall, width }, { pen, seed, spacing }, y) {
	const j = Math.round(y * tall + margin);
	let deepest = 0;
	const row = [];
	for (let i = 0; i < width; i += 1) {
		const k = j * width + i;
		row.push([faces[0].z[k] * tall, faces[1].z[k] * tall]);
		if (edge[k] > 0) {
			deepest = Math.max(deepest, ...row[i]);
		}
	}
	const height = Math.ceil(deepest * 2 + margin * 2);
	const ink = new Uint8ClampedArray(width * height);
	const room = (i, v) => {
		if (i < 0 || i >= width) {
			return -9;
		}
		const z = height / 2 - v - 0.5;
		return Math.min(row[i][0] - z, row[i][1] + z, edge[j * width + i] * tall * 1.5);
	};
	for (let v = 0; v < height; v += 1) {
		for (let i = 0; i < width; i += 1) {
			const here = room(i, v);
			const away = here / Math.max(0.6, Math.hypot(room(i + 1, v) - room(i - 1, v), room(i, v + 1) - room(i, v - 1)) / 2);
			const hand = 1 + 0.25 * noise(i / 21 + seed, v / 21);
			let amount = clamp(pen * 1.15 * hand - Math.abs(away - pen) + 0.5);
			if (away > 0) {
				const line = (i + v) / Math.SQRT2 / spacing;
				amount = Math.max(amount, clamp(pen * 0.42 * hand - Math.abs(line - Math.round(line)) * spacing + 0.5));
			}
			ink[v * width + i] = amount * 255;
		}
	}
	return { height, ink, width };
}

/*
arrange: rows of view names, such as [["front", "side"], ["section"]]
tall: the stone's height in pixels
cut: how far down the slice is
*/
export function draw(stone, { arrange = [["front", "side"], ["section"]], cut = 0.6, gap, night = false, pen, seed = 1, spacing, tall }) {
	const options = { night, pen: pen ?? tall / 520, seed, spacing: spacing ?? Math.max(3.4, tall / 88) };
	const margin = Math.ceil(options.pen * 3);
	const between = gap ?? Math.round(tall * 0.07);
	const map = survey(stone, tall, margin);
	const drawn = arrange.map((row) => row.map((name) => ({ name, ...(name === "section" ? section(map, options, cut) : views[name](map, stone, options)) })));
	const width = Math.max(...drawn.map((row) => row.reduce((sum, view) => sum + view.width + between, -between)));
	const height = drawn.reduce((sum, row) => sum + Math.max(...row.map((view) => view.height)) + between, -between);
	const ink = new Uint8ClampedArray(width * height);
	const hasCut = arrange.flat().includes("section");
	const [long, off] = [Math.round(tall * 0.035), Math.round(tall * 0.02)];
	let top = 0;
	for (const row of drawn) {
		let left = 0;
		for (const view of row) {
			for (let j = 0; j < view.height; j += 1) {
				ink.set(view.ink.subarray(j * view.width, (j + 1) * view.width), (top + j) * width + left);
			}
			// Short lines on either side say where the slice is.
			if (hasCut && view.name === "front") {
				const at = Math.round(cut * tall + margin);
				const line = view.ink.subarray(at * view.width, (at + 1) * view.width);
				const starts = [line.findIndex(Boolean) - off - long, line.findLastIndex(Boolean) + off];
				for (const start of starts.map((start) => Math.min(width - long, Math.max(0, start + left)))) {
					for (let j = 0; j < Math.max(1, Math.round(options.pen)); j += 1) {
						ink.fill(230, (top + at + j) * width + start, (top + at + j) * width + start + long);
					}
				}
			}
			left += view.width + between;
		}
		top += Math.max(...row.map((view) => view.height)) + between;
	}
	return { height, ink, width };
}

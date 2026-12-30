// The land in Pixel Camp, drawn a pixel at a time from a short list of colors. Only used to make the images.
import { seeded } from "./gl.js";

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((rank) => (rank + 0.5) / 16);
const hex = (color) => [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));

const looks = {
	light: {
		sky: ["#dcebf2", "#e4eff2", "#edf2ee", "#f6f1e4", "#fbead2", "#fbe0c0"],
		cloud: ["#f3dccb", "#fbefe2", "#fffaf2"],
		peaks: ["#8fa9c0", "#a5bccd", "#bccfd9", "#d3dfe2", "#f4f3ec"],
		far: ["#8fb0b3", "#a0bfbb", "#b4cec4"],
		middle: ["#4f8579", "#639a83", "#7db08d", "#9cc49b"],
		near: ["#1f5148", "#2c6a53", "#3f8359", "#5f9f5f", "#8bbb6b"],
		meadow: ["#4f9355", "#6fae5b", "#93c464", "#b6d678", "#d5e59a"],
		water: ["#86b5c2", "#9fc8cf", "#bcdad9", "#dcebe2", "#fdf3dd"],
		trail: ["#c39c6b", "#dcbb88", "#eed6ab"],
		rock: ["#6d7780", "#8f999e", "#b7bfbf", "#dcdfd8"],
		bark: ["#4a3530", "#6e4f3f", "#94705a"],
		tent: ["#8f2f26", "#c44a2f", "#e76f3c", "#f79a57"],
		canvas: ["#d6c39f", "#f4e6c4", "#fff7e2"],
		smoke: ["#d9dee0", "#eceeec", "#f8f7f2"],
		flowers: ["#fff6dc", "#f7c948", "#ef7f6a"],
		page: "#f7faf4",
	},
	dark: {
		sky: ["#0c1b22", "#0f222a", "#132b33", "#18363d", "#1f4347", "#295252"],
		cloud: ["#1a3a41", "#214750", "#2c5860"],
		peaks: ["#142d38", "#1a3843", "#22454f", "#2d5660", "#7fa3a2"],
		far: ["#10272e", "#143037", "#193a40"],
		middle: ["#0b1d22", "#0e2529", "#122e30", "#183937"],
		near: ["#050f13", "#08171a", "#0b1f21", "#0f2929", "#163632"],
		meadow: ["#081719", "#0b1f1f", "#0f2826", "#14322d", "#1b3d34"],
		water: ["#0f252d", "#143039", "#1b3f48", "#2a5a60", "#b9d2c4"],
		trail: ["#17302d", "#1f3b35", "#2a4a40"],
		rock: ["#0d1c20", "#15292d", "#20393c", "#31504f"],
		bark: ["#0a1315", "#121d1e", "#1c2a29"],
		tent: ["#2c1a1c", "#4c2a24", "#7a3f2a", "#b8622f"],
		canvas: ["#3a3a33", "#5a5648", "#8a7d5e"],
		smoke: ["#1d3a40", "#284a4f", "#355b5f"],
		flowers: ["#1f423b", "#24493f", "#1c3b36"],
		page: "#0b181b",
	},
};

export function land({ camp, fires = [], footer = false, height, marks = [], mode, seed = 5, shore: shoreline, smoke = true, time = 0, stands = [], width }) {
	const look = Object.fromEntries(Object.entries(looks[mode]).map(([name, colors]) => [name, Array.isArray(colors) ? colors.map(hex) : hex(colors)]));
	const dark = mode === "dark";
	const random = seeded(seed);
	const pixels = new Uint8ClampedArray(width * height * 4);
	// How much each pixel would take the fire's light: the ground and what stands on it do, the sky doesn't.
	const takes = new Float32Array(width * height);
	const table = Float32Array.from({ length: 4096 }, () => random());
	const value = (x, y = 0) => {
		const [i, j] = [Math.floor(x), Math.floor(y)];
		const [a, b] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
		const at = (u, v) => table[(((u * 73) ^ (v * 157)) & 4095) >>> 0];
		return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
	};
	const rough = (x, y = 0, octaves = 4) => {
		let [sum, size, total] = [0, 1, 0];
		for (let octave = 0; octave < octaves; octave += 1) {
			sum += value(x * 2 ** octave + octave * 17.3, y * 2 ** octave + octave * 5.1) * size;
			total += size;
			size *= 0.5;
		}
		return sum / total;
	};
	const set = (x, y, color, take = 1) => {
		x |= 0;
		y |= 0;
		if (x < 0 || y < 0 || x >= width || y >= height) {
			return;
		}
		const at = y * width + x;
		pixels.set(color, at * 4);
		pixels[at * 4 + 3] = 255;
		takes[at] = take;
	};
	const get = (x, y) => {
		const at = (Math.min(height - 1, Math.max(0, y | 0)) * width + Math.min(width - 1, Math.max(0, x | 0))) * 4;
		return [pixels[at], pixels[at + 1], pixels[at + 2]];
	};
	// A color from a ramp. Only pixels near a step between two are mixed.
	const pick = (ramp, amount, x, y, mix = 0.55) => {
		const level = Math.min(0.9999, Math.max(0, amount)) * ramp.length - 0.5 + (bayer[(y & 3) * 4 + (x & 3)] - 0.5) * mix;
		return ramp[Math.min(ramp.length - 1, Math.max(0, Math.round(level)))];
	};

	const horizon = Math.round(height * (footer ? 0.42 : 0.56));

	// Sky
	for (let y = 0; y < horizon + 6; y += 1) {
		for (let x = 0; x < width; x += 1) {
			if (footer) {
				continue;
			}
			set(x, y, pick(look.sky, (y / horizon) ** 1.25, x, y, 1), 0);
		}
	}
	if (!footer) {
		if (dark) {
			for (let index = 0; index < width / 5; index += 1) {
				const [x, y] = [Math.floor(random() * width), Math.floor(random() ** 1.3 * horizon * 0.8)];
				const bright = random();
				set(x, y, bright > 0.86 ? [226, 238, 226] : bright > 0.5 ? [120, 158, 158] : [62, 98, 102], 0);
				if (bright > 0.965) {
					for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
						set(x + dx, y + dy, [84, 122, 124], 0);
					}
				}
			}
		}
		// Long flat clouds low over the peaks
		for (let y = Math.round(horizon * 0.3); y < horizon * 0.86; y += 1) {
			for (let x = 0; x < width; x += 1) {
				const band = rough(x / 95 + 3, y / 13 + 9, 4);
				const cover = band - 0.655 + 0.05 * Math.sin(y / 17);
				if (cover > 0) {
					const below = rough(x / 95 + 3, (y + 3) / 13 + 9, 4) - 0.655 + 0.05 * Math.sin((y + 3) / 17);
					set(x, y, pick(look.cloud, below < cover ? 0.95 - cover * 4 : 0.35 + cover * 5, x, y, 0.4), 0);
				}
			}
		}
	}

	// Peaks: each pixel leans on the ridge above it, so faces run down from the tops.
	const range = ({ base, bright = 0, detail, frequency, offset, ramp, snow, tall }) => {
		const top = (x) => base - tall * (1 - Math.abs(2 * rough(x / frequency + offset, 0, 5) - 1)) ** 1.35;
		for (let x = 0; x < width; x += 1) {
			const crest = top(x);
			for (let y = Math.max(0, Math.round(crest)); y < horizon + 6; y += 1) {
				const down = y - crest;
				const lean = rough((x + down * 0.62) / detail + offset * 3, down / (detail * 5), 3) - rough((x + down * 0.62 + 2.6) / detail + offset * 3, down / (detail * 5), 3);
				const face = 0.5 - lean * 3.4 + bright;
				const haze = Math.min(1, Math.max(0, (y - (base - tall * 0.42)) / (tall * 0.6)));
				let color = pick(ramp.slice(0, snow ? 4 : ramp.length), face * 0.8 + haze * 0.35, x, y, 0.5);
				if (snow && down < tall * 0.3 * (0.35 + rough(x / 9, 4, 2)) && base - crest > tall * 0.42 && face > 0.42) {
					color = ramp[4];
				}
				set(x, y, color, 0);
			}
		}
	};
	if (!footer) {
		range({ base: horizon + 2, detail: 15, frequency: 130, offset: 1.7, ramp: look.peaks, snow: true, tall: height * 0.35 });
		range({ base: horizon + 3, bright: 0.05, detail: 12, frequency: 90, offset: 8.2, ramp: look.far, tall: height * 0.15 });
	}

	// Pines, lit from the left. Small ones are a few pixels, big ones have boughs.
	const pine = (cx, foot, tall, ramp, { bright = 0, take = 1 } = {}) => {
		const half = tall * 0.24;
		const lean = (random() - 0.5) * 0.04 * tall;
		if (tall > 24) {
			for (let y = foot - tall * 0.14; y < foot; y += 1) {
				for (let dx = -Math.max(1, tall * 0.018); dx <= tall * 0.018; dx += 1) {
					set(cx + dx, y, look.bark[dx < 0 ? 1 : 0], take);
				}
			}
		}
		const tiers = Math.max(2, Math.round(tall / 7.5));
		const jag = random() * 100;
		for (let y = 0; y < tall * 0.93; y += 1) {
			const t = y / (tall * 0.93);
			const step = (t * tiers) % 1;
			const tier = Math.floor(t * tiers);
			const wide = half * (t * 0.86 + 0.1) * (0.56 + 0.58 * step) + (tall > 24 ? (value(jag + y * 0.9, 3) - 0.5) * 3 : 0);
			const other = half * (t * 0.86 + 0.1) * (0.56 + 0.58 * step) + (tall > 24 ? (value(jag + y * 0.9, 9) - 0.5) * 3 : 0);
			const middle = cx + lean * (1 - t);
			for (let x = Math.round(middle - wide); x <= Math.round(middle + other); x += 1) {
				const across = (x - middle) / Math.max(1, (x < middle ? wide : other));
				const clump = tall > 24 ? value(x * 0.42 + tier * 7, y * 0.5) - 0.5 : 0;
				const light = 0.42 - across * 0.34 + (step - 0.35) * -0.36 + clump * 0.55 + bright;
				set(x, foot - tall + y, pick(ramp, light, x, y, 0.35), take);
			}
		}
	};

	// A hill covered in trees: rows of them from the back to the front, darker toward the viewer.
	const woods = ({ base, bright = 0, frequency, gap, offset, ramp, rows, size, swell, until = horizon + 8 }) => {
		const top = (x) => base - swell * rough(x / frequency + offset, 0, 3);
		for (let x = 0; x < width; x += 1) {
			for (let y = Math.round(top(x)); y < until; y += 1) {
				set(x, y, pick(ramp, 0.2 + bright, x, y, 0.4), 0.1);
			}
		}
		for (let row = 0; row < rows; row += 1) {
			for (let x = -5 + random() * gap; x < width + 5; x += gap * (0.55 + random() * 0.9)) {
				const thin = rough(x / 40 + row * 3 + offset, 7, 2);
				if (thin < 0.36) {
					continue;
				}
				pine(Math.round(x), Math.round(top(x) + row * size * 0.55 + size * 0.45), Math.round(size * (0.7 + random() * 0.65)), ramp, { bright: bright + 0.2 - row / rows / 4, take: 0.15 });
			}
		}
	};
	if (footer) {
		// Nothing above the trees but the page.
		woods({ base: horizon + 2, bright: 0.32, frequency: 120, gap: 5, offset: 2.4, ramp: look.middle, rows: 2, size: 13, swell: height * 0.16, until: height });
	} else {
		woods({ base: horizon + 1, bright: 0.24, frequency: 150, gap: 3.4, offset: 4.4, ramp: look.middle, rows: 3, size: 8, swell: height * 0.12 });
	}

	// The lake, with whatever is above it upside down in it
	const shore = (x) => {
		const bend = shoreline ? shoreline(x) : 0;
		return Math.round(horizon + height * (footer ? 0.17 : 0.155) + 5 * (rough(x / 70, 40, 3) - 0.5) + bend);
	};
	const line = horizon + (footer ? Math.round(height * 0.1) : 3);
	for (let y = line; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			if (y >= shore(x)) {
				continue;
			}
			const depth = (y - line) / (height * 0.16);
			const wobble = Math.round((value(x / 7, y * 1.7) - 0.5) * (1 + depth * 9));
			const mirrored = get(x + wobble, line - 1 - (y - line) * 1.75);
			const tint = look.water[Math.min(3, Math.floor(1 + depth * 1.4))];
			const amount = dark ? 0.5 : 0.52;
			// Kept to whole steps so that it doesn't add dozens of colors.
			let color = mirrored.map((part, index) => Math.round((part * (1 - amount) + tint[index] * amount) / 6) * 6);
			const glint = rough(x / 26 + 9, y / 1.15, 2);
			if (glint > 0.7 - depth * 0.03) {
				color = look.water[glint > 0.79 ? 4 : 3];
				if (dark && glint <= 0.79) {
					color = look.water[2];
				}
			}
			if (y === line) {
				color = look.water[dark ? 2 : 3];
			}
			set(x, y, color, 0.35);
		}
	}

	// The near bank
	const trail = (y) => {
		const t = (y - horizon) / (height - horizon);
		return camp ? camp.x + 26 - 150 * (t - 0.45) + 34 * Math.sin(t * 7) : 0;
	};
	const path = (x) => Math.round(height * 0.8 + 3.5 * Math.sin(x / 46) + 3 * Math.sin(x / 19 + 1));
	for (let x = 0; x < width; x += 1) {
		const edge = shore(x);
		for (let y = edge; y < height; y += 1) {
			const depth = (y - edge) / (height - edge);
			const patch = rough(x / 34, y / 9 + 60, 3);
			let light = 0.2 + depth * 0.42 + (patch - 0.5) * 1.05;
			if (y - edge < 2) {
				light = 0.05;
			}
			let color = pick(look.meadow, light, x, y, 0.8);
			if (camp) {
				const wide = 2.5 + depth * 15;
				const off = Math.abs(x - trail(y)) - wide * (0.85 + 0.35 * value(x / 5, y / 4));
				if (off < 0 && depth > 0.16) {
					color = pick(look.trail, 0.72 - (off > -2 ? 0.5 : 0) + (patch - 0.5) * 0.9, x, y, 0.6);
				}
			}
			if (footer) {
				const off = Math.abs(y - path(x));
				if (off < 2.6 + value(x / 4, 2)) {
					color = pick(look.trail, y > path(x) + 1 ? 0.3 : 0.8, x, y, 0.5);
				}
			}
			set(x, y, color, 1);
		}
	}
	// Tufts and flowers
	for (let index = 0; index < width * 1.5; index += 1) {
		const x = Math.floor(random() * width);
		const edge = shore(x);
		const y = Math.floor(edge + 4 + random() * (height - edge - 5));
		if (get(x, y).join() === look.trail[1].join() || get(x, y).join() === look.trail[2].join()) {
			continue;
		}
		const depth = (y - edge) / (height - edge);
		if (random() < 0.13 && depth > 0.25) {
			set(x, y - 2, look.flowers[Math.floor(random() * 3)]);
			set(x, y - 1, look.meadow[0]);
			if (random() < 0.4) {
				set(x + 1, y - 2, look.flowers[0]);
			}
			continue;
		}
		const tall = 1 + Math.round(depth * 3 * random());
		for (let step = 0; step <= tall; step += 1) {
			set(x, y - step, look.meadow[step === tall ? 4 : random() < 0.5 ? 0 : 1]);
		}
		if (depth > 0.4) {
			set(x + 1, y, look.meadow[0]);
			set(x - 1, y - 1, look.meadow[1]);
		}
	}

	const shadow = (cx, y, wide) => {
		for (let dy = -1; dy <= wide * 0.12; dy += 1) {
			for (let dx = -wide * 0.3; dx < wide; dx += 1) {
				if (Math.hypot((dx - wide * 0.35) / (wide * 0.62), (dy - wide * 0.02) / (wide * 0.09)) < 1) {
					set(cx + dx, y + dy, pick(look.meadow, 0.08, cx + dx, y + dy, 0.4));
				}
			}
		}
	};
	const rock = (cx, foot, wide) => {
		shadow(cx, foot, wide * 0.9);
		const tall = wide * 0.62;
		for (let y = 0; y < tall; y += 1) {
			const t = y / tall;
			const half = (wide / 2) * Math.sqrt(1 - (1 - t) ** 2.2) * (0.9 + 0.2 * value(y / 3, cx));
			for (let x = -Math.round(half); x <= half; x += 1) {
				set(cx + x, foot - tall + y, pick(look.rock, 0.75 - (x / wide) * 0.9 - t * 0.35 + (value((cx + x) / 4, y / 3) - 0.5) * 0.5, cx + x, y, 0.4));
			}
		}
	};

	// Everything with a foot, from the back to the front
	const things = [...stands.map((stand) => ({ ...stand, draw: () => { shadow(stand.x, stand.y, stand.tall * 0.42); pine(stand.x, stand.y, stand.tall, look.near, { bright: stand.bright ?? 0 }); } }))];
	const kinds = {
		bridge({ x, y }) {
			for (let dx = -17; dx <= 17; dx += 1) {
				const arch = Math.round(3 * (1 - (dx / 17) ** 2));
				for (let dy = 0; dy < 4; dy += 1) {
					set(x + dx, y - arch + dy, look.bark[dy === 0 ? 2 : dx % 4 === 0 ? 0 : 1]);
				}
				set(x + dx, y - arch - 6, look.bark[2]);
				if (dx % 6 === 0) {
					for (let dy = 1; dy < 6; dy += 1) {
						set(x + dx, y - arch - dy, look.bark[1]);
					}
				}
			}
		},
		cairn({ x, y }) {
			for (const [at, wide] of [[0, 14], [-5, 11], [-9, 8], [-12, 5]]) {
				rock(x + (at % 2), y + at, wide);
			}
		},
		canoe({ x, y }) {
			for (let dx = -17; dx <= 17; dx += 1) {
				const curve = Math.round(5 * Math.abs(dx / 17) ** 3);
				for (let dy = 0; dy < 5 - Math.round(3 * Math.abs(dx / 17) ** 2); dy += 1) {
					set(x + dx, y - curve + dy, look.tent[dy === 0 ? 3 : dy === 1 ? 2 : 1]);
				}
				if (Math.abs(dx) < 13) {
					set(x + dx, y - curve - 1, look.bark[1]);
				}
			}
		},
		log({ x, y }) {
			for (let dx = 0; dx < 22; dx += 1) {
				for (let dy = 0; dy < 5; dy += 1) {
					set(x + dx, y - 5 + dy, look.bark[dy === 0 ? 2 : dy < 3 ? 1 : 0]);
				}
			}
			for (const [dx, dy] of [[0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3]]) {
				set(x + dx - 1, y - 5 + dy, look.canvas[dx === 1 && dy === 2 ? 0 : 1]);
			}
		},
		rock: ({ wide = 16, x, y }) => rock(x, y, wide),
		sign({ x, y }) {
			for (let dy = 0; dy < 17; dy += 1) {
				set(x, y - dy, look.bark[1]);
				set(x + 1, y - dy, look.bark[0]);
			}
			for (const [top, from, to, way] of [[15, -8, 5, -1], [9, -4, 9, 1]]) {
				for (let dy = 0; dy < 4; dy += 1) {
					const nib = way * (dy === 1 || dy === 2 ? 1 : 0);
					for (let dx = from + (way < 0 ? nib : 0); dx <= to + (way > 0 ? nib : 0); dx += 1) {
						set(x + dx, y - top + dy, look.canvas[dy === 3 ? 0 : 1]);
					}
				}
			}
		},
		tent({ x, y }) {
			shadow(x + 8, y, 46);
			const [tall, half, back] = [27, 17, 21];
			// The far side runs back from the ridge.
			for (let dy = 0; dy <= tall; dy += 1) {
				const t = dy / tall;
				const slope = half * t;
				for (let dx = 0; dx <= back + slope * 0.55; dx += 1) {
					const right = slope + dx - slope * 0.0;
					if (dx > back * (1 - t * 0.12)) {
						continue;
					}
					const color = pick(look.tent, 0.62 - t * 0.35 - (dx / back) * 0.12, Math.round(x + right), dy, 0.5);
					for (let fill = 0; fill < 2; fill += 1) {
						set(x + right + fill, y - tall + dy + Math.round(dx * -0.12) - (dy ? fill : 0), color);
					}
				}
			}
			for (let dy = 0; dy <= tall; dy += 1) {
				const slope = Math.round((half * dy) / tall);
				for (let dx = -slope; dx <= slope; dx += 1) {
					const open = Math.abs(dx + 1) < (slope - 4) * 0.62 && dy > 7;
					set(x + dx, y - tall + dy, open ? look.tent[0].map((part) => part * (dark ? 1.5 : 0.62)) : pick(look.tent, dx < 0 ? 0.97 : 0.76, x + dx, dy, 0.3));
				}
				set(x - slope, y - tall + dy, look.tent[3]);
			}
			for (let dy = 0; dy < 4; dy += 1) {
				set(x, y - tall - dy, look.bark[1]);
			}
			for (let step = 0; step < 9; step += 1) {
				set(x - half - step, y - 9 + step, look.canvas[1]);
				set(x + half + back + step, y - 12 + step, look.canvas[0]);
			}
		},
		tower({ x, y }) {
			for (let dy = 0; dy < 44; dy += 1) {
				const half = Math.round(5 + dy * 0.14);
				set(x - half, y - 44 + dy, look.bark[2]);
				set(x + half, y - 44 + dy, look.bark[0]);
				const cross = Math.round((((dy % 14) / 14) * 2 - 1) * half);
				set(x + cross, y - 44 + dy, look.bark[1]);
				set(x - cross, y - 44 + dy, look.bark[0]);
			}
			for (let dy = 0; dy < 12; dy += 1) {
				for (let dx = -8; dx <= 8; dx += 1) {
					const window = dy > 3 && dy < 8 && Math.abs(dx) < 6;
					set(x + dx, y - 55 + dy, window ? (dark ? [255, 196, 104] : look.water[1]) : look.bark[dx < 2 ? 2 : 1]);
				}
			}
			for (let dy = 0; dy < 6; dy += 1) {
				for (let dx = -2 - dy * 1.7; dx <= 2 + dy * 1.7; dx += 1) {
					set(x + dx, y - 61 + dy, look.tent[dx < 0 ? 2 : 1]);
				}
			}
		},
	};
	for (const mark of marks) {
		things.push({ ...mark, draw: () => kinds[mark.kind](mark) });
	}
	for (const thing of things.toSorted((a, b) => a.y - b.y)) {
		thing.draw();
	}

	// Night: the fire lights what's near it, in steps.
	for (const fire of fires) {
		for (let y = 0; y < height; y += 1) {
			for (let x = 0; x < width; x += 1) {
				const at = y * width + x;
				if (!takes[at] || !dark) {
					continue;
				}
				const far = Math.hypot(x - fire.x, (y - fire.y + 3) * 1.9) / fire.reach;
				const strength = Math.max(0, 1 - far) ** 1.5 * takes[at];
				const level = Math.floor(strength * 7 + (bayer[(y & 3) * 4 + (x & 3)] - 0.5) * 0.9 + 0.5) / 7;
				if (level > 0) {
					const [red, green, blue] = pixels.subarray(at * 4, at * 4 + 3);
					pixels.set([red + (red * 1.5 + 118) * level, green + (green * 0.9 + 52) * level, blue + (blue * 0.15 + 14) * level], at * 4);
				}
			}
		}
	}
	for (const fire of fires) {
		drawFire(set, look, fire, Math.round(time * frames) % 3);
		if (smoke && !footer) {
			drawSmoke(set, get, look, fire, time, dark);
		}
	}
	return { height, pixels, width };
}

const flames = [
	["....o....", "...oo....", "...oyo...", "..oyyo.o.", ".ooywyoo.", ".oywwyyo.", ".oywwwyo.", "..oyyyo.."],
	[".....o...", "....oo...", "..o.oyo..", "..ooyyo..", ".oyywyoo.", ".oywwwyo.", ".oyywwyo.", "..oyyyo.."],
	["...o.....", "...oo.o..", "..oyo.o..", "..oyyoo..", ".ooywyyo.", ".oywwyyo.", ".oywwwyo.", "..oyyyo.."],
];
const glow = { o: [240, 112, 34], w: [255, 246, 204], y: [255, 194, 66] };

export function drawFire(set, look, { x, y }, frame) {
	for (const [dx, dy, tone] of [[-7, 0, 1], [-6, 1, 0], [-4, 2, 1], [-1, 2, 2], [2, 2, 1], [5, 1, 0], [6, 0, 1], [-6, -1, 2], [6, -1, 2]]) {
		set(x + dx, y + dy, look.rock[tone + 1]);
		set(x + dx + 1, y + dy, look.rock[tone]);
	}
	for (let dx = -4; dx <= 4; dx += 1) {
		set(x + dx, y + (dx > 0 ? 0 : 1), look.bark[1]);
		set(x + dx, y + (dx > 0 ? 1 : 0), look.bark[0]);
	}
	for (const [row, cells] of flames[frame].entries()) {
		for (const [column, cell] of [...cells].entries()) {
			if (cell !== ".") {
				set(x - 4 + column, y - 8 + row, glow[cell]);
			}
		}
	}
}

// Rises, drifts right and thins out. `turn` goes from 0 to 1 and back to the start.
export function drawSmoke(set, get, look, { x, y }, turn, dark, tall = 108) {
	for (let rise = 0; rise < tall; rise += 1) {
		const t = rise / tall;
		const middle = x + 1 + 30 * t ** 1.5 + (2 + 6 * t) * Math.sin(rise / 11 - turn * Math.PI * 2);
		const wide = 0.8 + 5.5 * t * (1 + 0.35 * Math.sin(rise / 6.5 - turn * Math.PI * 4));
		for (let dx = -Math.round(wide); dx <= wide; dx += 1) {
			const [px, py] = [Math.round(middle + dx), y - 10 - rise];
			const dense = (1 - t) * 0.85 * (1 - Math.abs(dx) / (wide + 1)) + 0.12;
			if (dense > bayer[((py + 64) & 3) * 4 + (px & 3)] * 0.9 + t * 0.12) {
				set(px, py, look.smoke[dx < -wide * 0.2 ? 2 : dx < wide * 0.4 ? 1 : 0], 0);
			}
		}
	}
}

const camp = { x: 742, y: 218 };
const scene = {
	camp,
	fires: [{ reach: 118, x: 742, y: 219 }],
	height: 290,
	marks: [
		{ kind: "tent", x: 786, y: 216 },
		{ kind: "log", x: 706, y: 228 },
		{ kind: "canoe", x: 648, y: 209 },
		{ kind: "rock", wide: 17, x: 600, y: 236 },
		{ kind: "rock", wide: 9, x: 614, y: 238 },
		{ kind: "rock", wide: 22, x: 930, y: 252 },
		{ kind: "rock", wide: 13, x: 330, y: 240 },
	],
	shore: (x) => 8 * Math.sin(x / 140 - 0.6) + 4 * Math.sin(x / 57 + 2.4) - 2,
	stands: [
		{ tall: 54, x: 842, y: 212 }, { tall: 76, x: 858, y: 217 }, { tall: 48, x: 876, y: 214 }, { tall: 96, x: 894, y: 227 }, { tall: 58, x: 911, y: 221 }, { tall: 122, x: 962, y: 246 }, { tall: 72, x: 985, y: 232 }, { tall: 64, x: 1031, y: 225 }, { tall: 108, x: 1048, y: 250 }, { tall: 80, x: 1066, y: 240 }, { tall: 136, x: 1122, y: 270 }, { tall: 86, x: 1148, y: 238 }, { tall: 62, x: 1172, y: 228 }, { tall: 118, x: 1206, y: 258 }, { tall: 152, x: 1262, y: 286 },
		{ tall: 40, x: 536, y: 216 }, { tall: 58, x: 522, y: 220 }, { tall: 46, x: 500, y: 218 }, { tall: 86, x: 462, y: 233 }, { tall: 60, x: 446, y: 226 }, { tall: 48, x: 428, y: 222 }, { tall: 108, x: 376, y: 248 }, { tall: 70, x: 355, y: 234 }, { tall: 56, x: 300, y: 224 }, { tall: 130, x: 284, y: 264 }, { tall: 84, x: 262, y: 244 }, { tall: 66, x: 214, y: 228 }, { tall: 100, x: 196, y: 246 }, { tall: 150, x: 132, y: 284 }, { tall: 88, x: 156, y: 250 }, { tall: 64, x: 104, y: 232 }, { tall: 128, x: 46, y: 268 }, { tall: 78, x: 66, y: 242 }, { tall: 92, x: 12, y: 250 },
	],
	width: 1280,
};

// Every plugin has its own stretch of the trail, in the order they're in the sidebar.
export const stretch = 170;
export const stops = ["json", "md", "package-json", "ts", "yaml", "browser", "flint", "jsx", "node", "spelling", "astro", "changesets", "css", "next", "nuxt", "react", "solid", "svelte", "vitest", "vue", "performance"];
const along = [
	["sign", 0], ["rock", 1, { wide: 20 }], ["bridge", 2], ["tent", 3], ["cairn", 4], ["canoe", 5], ["log", 6.55], ["tower", 7], ["rock", 8, { wide: 26 }], ["sign", 9], ["cairn", 10], ["bridge", 11], ["log", 12], ["tent", 13], ["canoe", 14], ["rock", 15, { wide: 17 }], ["cairn", 16], ["tower", 17], ["bridge", 18], ["sign", 19], ["log", 20],
];
export function strip(mode) {
	const height = 96;
	const random = seeded(21);
	const width = stretch * stops.length;
	const stands = [];
	for (let x = 0; x < width; x += 16 + random() * 46) {
		const into = (x % stretch) / stretch;
		const tall = 22 + random() * 46;
		if (into < 0.32 || into > 0.68) {
			stands.push({ tall, x: Math.round(x), y: Math.round(63 + random() * 9 + (tall > 50 ? 18 : 0)) });
		}
	}
	const marks = along.map(([kind, at, more]) => ({ kind, x: Math.round((at + 0.5) * stretch), y: { bridge: 79, canoe: 66, tower: 72 }[kind] ?? 73, ...more }));
	return land({ fires: [{ reach: 70, x: Math.round(6.42 * stretch), y: 74 }, { reach: 46, x: Math.round(3.3 * stretch), y: 74 }, { reach: 46, x: Math.round(13.3 * stretch), y: 74 }], footer: true, height, marks, mode, seed: 9, stands, width });
}

// The camp again and again as its smoke rises, six across: 24 pictures of the part from 720, 98.
const frames = 24;
function reel(mode) {
	const canvas = new OffscreenCanvas(96 * 6, 130 * 4);
	const pen = canvas.getContext("2d");
	for (let frame = 0; frame < frames; frame += 1) {
		const drawn = land({ ...scene, mode, time: frame / frames });
		const x = (frame % 6) * 96;
		const y = Math.floor(frame / 6) * 130;
		pen.putImageData(new ImageData(drawn.pixels, drawn.width, drawn.height), x - 720, y - 98, 720, 98, 96, 130);
	}
	return canvas;
}

export function still({ mode, part }) {
	if (part === "reel") {
		return reel(mode);
	}
	const drawn = part === "strip" ? strip(mode) : land({ ...scene, mode });
	const canvas = new OffscreenCanvas(drawn.width, drawn.height);
	canvas.getContext("2d").putImageData(new ImageData(drawn.pixels, drawn.width, drawn.height), 0, 0);
	return canvas;
}

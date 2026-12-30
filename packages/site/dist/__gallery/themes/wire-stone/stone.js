// A worked flint in lines, the way archaeologists draw them: edges, the ripples in each scar, and hidden lines dashed.
import { seeded, turn } from "../../kits/render/gl.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a, b, scale = 1) => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
const unit = (a) => {
	const length = Math.hypot(...a);
	return a.map((part) => part / length);
};

// How far the stone reaches in a direction, before it's cut: wide at the foot, pointed at the top, and flat.
const reach = (n) => {
	const flat = [n[0] * 0.98, n[1], n[2] * 0.58];
	const length = Math.hypot(...flat);
	return Math.max(-0.5 * flat[1] - 0.12 * flat[0] + 0.72 * length, 0.5 * flat[1] + 0.16 * flat[0] + 0.5 * length, 1.4 * flat[1] - 0.06 * flat[0] + 0.02 * length);
};

export function build(seed = 1, count = 30) {
	const random = seeded(seed);
	const planes = [];
	for (let index = 0; index < count; index += 1) {
		const y = 1 - (2 * index + 1) / count + (random() - 0.5) * 0.05;
		const around = index * 2.399963 + (random() - 0.5) * 0.8;
		const flat = Math.sqrt(Math.max(0, 1 - y * y));
		const n = unit([Math.cos(around) * flat, y, (Math.sin(around) * flat) / 0.62]);
		planes.push({ d: reach(n) * (0.8 + random() * 0.2), n });
	}
	// The corners are where three planes meet and no other cuts them off.
	const faces = planes.map((plane) => ({ ...plane, corners: [] }));
	for (let a = 0; a < count; a += 1) {
		for (let b = a + 1; b < count; b += 1) {
			for (let c = b + 1; c < count; c += 1) {
				const [p, q, r] = [planes[a], planes[b], planes[c]];
				const volume = dot(p.n, cross(q.n, r.n));
				if (Math.abs(volume) < 1e-6) {
					continue;
				}
				let point = [0, 0, 0];
				point = plus(point, cross(q.n, r.n), p.d / volume);
				point = plus(point, cross(r.n, p.n), q.d / volume);
				point = plus(point, cross(p.n, q.n), r.d / volume);
				if (planes.every(({ d, n }) => dot(n, point) <= d + 1e-6)) {
					for (const at of [a, b, c]) {
						faces[at].corners.push(point);
					}
				}
			}
		}
	}
	const kept = faces.filter(({ corners }) => corners.length > 2);
	const edges = new Map();
	for (const [index, face] of kept.entries()) {
		const middle = face.corners.reduce((sum, corner) => plus(sum, corner, 1 / face.corners.length), [0, 0, 0]);
		const across = unit(minus(face.corners[0], middle));
		const up = cross(face.n, across);
		const angle = (corner) => Math.atan2(dot(minus(corner, middle), up), dot(minus(corner, middle), across));
		face.corners = face.corners.toSorted((p, q) => angle(p) - angle(q));
		face.middle = middle;
		for (const [at, from] of face.corners.entries()) {
			const to = face.corners[(at + 1) % face.corners.length];
			const key = [from, to].map((point) => point.map((part) => part.toFixed(4)).join()).toSorted().join("|");
			if (!edges.has(key)) {
				edges.set(key, { faces: [], from, to });
			}
			edges.get(key).faces.push(index);
		}
	}

	// Outward from the middle of the stone to its surface.
	const surface = (around, y) => {
		const way = [Math.cos(around), 0, Math.sin(around)];
		let [far, which] = [1e3, 0];
		for (const [index, { d, n }] of kept.entries()) {
			const facing = dot(n, way);
			if (facing > 1e-5) {
				const t = (d - n[1] * y) / facing;
				if (t < far) {
					[far, which] = [t, index];
				}
			}
		}
		return { face: which, point: [way[0] * far, y, way[2] * far] };
	};

	// The squiggle's waves are all as long as each other, measured along the stone.
	const STEPS = 720;
	const lengths = [0];
	for (let step = 1; step <= STEPS; step += 1) {
		const [from, to] = [step - 1, step].map((at) => surface((at / STEPS) * 6.283185, -0.44).point);
		lengths.push(lengths.at(-1) + Math.hypot(...minus(to, from)));
	}
	const waist = (around) => {
		const at = (((around / 6.283185) % 1) + 1) % 1 * STEPS;
		const low = Math.min(STEPS - 1, Math.floor(at));
		const length = lengths[low] + (lengths[low + 1] - lengths[low]) * (at - low);
		return -0.44 + 0.05 * Math.sin((length / lengths.at(-1)) * 6.283185 * 24);
	};

	// Ripples spread through each scar from where it was struck, at the corner nearest the stone's rim.
	const ripples = [];
	for (const [index, face] of kept.entries()) {
		const rim = face.corners.toSorted((p, q) => Math.abs(q[0]) + Math.abs(q[1]) * 0.35 - Math.abs(p[0]) - Math.abs(p[1]) * 0.35)[0];
		const struck = plus(rim, minus(rim, face.middle), 0.18);
		const across = unit(minus(face.middle, struck));
		const up = cross(face.n, across);
		const inside = (point, room = 0) => face.corners.every((from, at) => {
			const to = face.corners[(at + 1) % face.corners.length];
			return dot(cross(minus(to, from), minus(point, from)), face.n) / Math.hypot(...minus(to, from)) > room;
		});
		const longest = Math.max(...face.corners.map((corner) => Math.hypot(...minus(corner, struck))));
		let order = 0;
		for (let r = 0.09 + random() * 0.03; r < longest; r += 0.034 + 0.011 * Math.sin(order * 0.9) + r * 0.018) {
			order += 1;
			const wobble = random() * 6;
			// Each line fades in at its own darkness, so shading grows evenly as the stone turns.
			const rank = [0, 4, 2, 6, 1, 5, 3, 7][order % 8] / 8;
			let run = [];
			const flush = () => {
				if (run.length > 2) {
					ripples.push({ face: index, points: run, rank });
				}
				run = [];
			};
			const parts = Math.max(16, Math.round(r * 90));
			for (let step = -parts; step <= parts; step += 1) {
				const angle = (step / parts) * 1.5;
				const round = r * (1 + 0.018 * Math.sin(angle * 5 + wobble));
				const point = plus(plus(struck, across, Math.cos(angle) * round), up, Math.sin(angle) * round);
				const band = Math.abs(point[1] - waist(Math.atan2(point[2], point[0]))) < 0.042;
				if (inside(point, 0.012 + 0.02 * ((order * 0.618) % 1)) && !band) {
					run.push(point);
				} else {
					flush();
				}
			}
			flush();
		}
	}

	const squiggle = [-1, 1].map((side) => {
		const points = [];
		for (let step = 0; step <= 900; step += 1) {
			const around = (step / 900) * 6.283185;
			points.push(surface(around, waist(around) + side * 0.02));
		}
		return points;
	});

	return { edges: [...edges.values()].filter(({ faces: both }) => both.length === 2), faces: kept, ripples, squiggle };
}

export const rest = [-0.12, 0.5, -0.24];
const light = unit([-0.55, 0.6, 0.62]);

// Calls `line(points, look)` for every stroke, in the order to draw them. Points are flat x, y pairs in units of the stone.
export function project(stone, angles, line) {
	const m = turn(...angles);
	const camera = 6.2;
	const place = ([x, y, z]) => {
		const depth = m[2] * x + m[5] * y + m[8] * z;
		const near = camera / (camera - depth);
		return [(m[0] * x + m[3] * y + m[6] * z) * near, -(m[1] * x + m[4] * y + m[7] * z) * near];
	};
	const rotate = (n) => [m[0] * n[0] + m[3] * n[1] + m[6] * n[2], m[1] * n[0] + m[4] * n[1] + m[7] * n[2], m[2] * n[0] + m[5] * n[1] + m[8] * n[2]];
	const facing = stone.faces.map(({ middle, n }) => {
		const turned = rotate(n);
		const at = rotate(middle);
		const view = unit([-at[0], -at[1], camera - at[2]]);
		return { dark: 1 - Math.max(0, dot(turned, light)), seen: dot(turned, view) };
	});
	for (const { faces, from, to } of stone.edges) {
		if (faces.every((face) => facing[face].seen <= 0)) {
			line([place(from), place(to)], "hidden");
		}
	}
	const runs = stone.squiggle.map((points) => {
		const list = [];
		for (const { face, point } of points) {
			const seen = facing[face].seen > 0;
			if (list.at(-1)?.seen !== seen) {
				list.push({ points: list.length ? [list.at(-1).points.at(-1)] : [], seen });
			}
			list.at(-1).points.push(place(point));
		}
		return list;
	});
	for (const { points, seen } of runs[0]) {
		if (!seen) {
			line(points, "hidden");
		}
	}
	for (const { face, points, rank } of stone.ripples) {
		const { dark, seen } = facing[face];
		const strong = Math.min(1, Math.max(0, (dark * 1.3 - 0.1 - rank) * 5)) * Math.min(1, seen * 6);
		if (strong > 0.03) {
			line(points.map((point) => place(point)), "ripple", strong);
		}
	}
	let spark;
	for (const edge of stone.edges) {
		const seen = edge.faces.filter((face) => facing[face].seen > 0).length;
		if (edge === stone.spark) {
			spark = { points: [place(edge.from), place(edge.to)], seen };
		} else if (seen) {
			line([place(edge.from), place(edge.to)], seen === 1 ? "outline" : "edge");
		}
	}
	for (const { points, seen } of runs.flat()) {
		if (seen) {
			line(points, "squiggle");
		}
	}
	if (spark) {
		line(spark.points, spark.seen ? "spark" : "spark-hidden");
	}
}

// The edge that would strike the spark: the longest on the right, near the top, as it stands at rest.
export function ready(seed, count) {
	const stone = build(seed, count);
	const m = turn(...rest);
	const score = ({ from, to }) => {
		const middle = plus(from, minus(to, from), 0.5);
		const [x, y, z] = [m[0] * middle[0] + m[3] * middle[1] + m[6] * middle[2], m[1] * middle[0] + m[4] * middle[1] + m[7] * middle[2], m[2] * middle[0] + m[5] * middle[1] + m[8] * middle[2]];
		return Math.hypot(...minus(to, from)) * (x > 0.12 && y > 0.1 && z > 0.05 ? 1 : 0.01) * (1 + y * 0.6);
	};
	stone.spark = stone.edges.toSorted((a, b) => score(b) - score(a))[0];
	return stone;
}

const weights = { edge: 1.5, hidden: 0.8, outline: 2.4, ripple: 0.75, spark: 4, "spark-hidden": 1.6, squiggle: 1.7 };

export function draw(pen, stone, { accent, angles, ink, scale, weight = 1, x, y }) {
	pen.lineCap = "round";
	pen.lineJoin = "round";
	// Lines that look the same are drawn together, which is most of the speed.
	const groups = new Map();
	project(stone, angles, (points, look, strong = 1) => {
		const alpha = look === "hidden" ? 0.42 : look === "ripple" ? Math.ceil(strong * 5) / 5 : 1;
		const key = `${look} ${alpha}`;
		if (!groups.has(key)) {
			groups.set(key, { alpha, look, path: new Path2D() });
		}
		const { path } = groups.get(key);
		path.moveTo(x + points[0][0] * scale, y + points[0][1] * scale);
		for (const [px, py] of points.slice(1)) {
			path.lineTo(x + px * scale, y + py * scale);
		}
	});
	const order = Object.keys(weights);
	for (const { alpha, look, path } of [...groups.values()].toSorted((a, b) => ["hidden", "spark-hidden", "ripple", "edge", "outline", "squiggle", "spark"].indexOf(a.look) - ["hidden", "spark-hidden", "ripple", "edge", "outline", "squiggle", "spark"].indexOf(b.look))) {
		pen.globalAlpha = alpha;
		pen.lineWidth = weights[look] * weight;
		pen.strokeStyle = look.startsWith("spark") ? accent : ink;
		pen.setLineDash(look.includes("hidden") ? [4.5 * weight, 4.5 * weight] : []);
		pen.stroke(path);
	}
	pen.globalAlpha = 1;
	pen.setLineDash([]);
	return order;
}

export function toSvg(stone, { angles, digits = 0, name = "", scale = 400, weight = 1 }) {
	const groups = new Map();
	let [left, top, right, bottom] = [1e9, 1e9, -1e9, -1e9];
	project(stone, angles, (points, look, strong = 1) => {
		const alpha = look === "ripple" ? Math.ceil(strong * 3) : 0;
		const key = `${look}${alpha || ""}`;
		const flat = points.map(([px, py]) => [px * scale, py * scale]);
		for (const [px, py] of flat) {
			[left, top, right, bottom] = [Math.min(left, px), Math.min(top, py), Math.max(right, px), Math.max(bottom, py)];
		}
		// Straight runs don't need every point.
		const thin = flat.filter((_, index) => index % 2 === 0 || index === flat.length - 1);
		let path = "";
		let [lx, ly] = [0, 0];
		for (const [index, [px, py]] of thin.entries()) {
			const [rx, ry] = [Number(px.toFixed(digits)), Number(py.toFixed(digits))];
			path += index ? `l${Number((rx - lx).toFixed(digits))} ${Number((ry - ly).toFixed(digits))}` : `M${rx} ${ry}`;
			[lx, ly] = [rx, ry];
		}
		groups.set(key, (groups.get(key) ?? "") + path.replaceAll(" -", "-"));
	});
	const pad = 4 * weight;
	const attributes = {
		edge: `stroke-width="${1.5 * weight}"`,
		hidden: `stroke-width="${0.8 * weight}" stroke-dasharray="${4.5 * weight}" opacity=".42"`,
		outline: `stroke-width="${2.4 * weight}"`,
		ripple1: `stroke-width="${0.75 * weight}" opacity=".35"`,
		ripple2: `stroke-width="${0.75 * weight}" opacity=".68"`,
		ripple3: `stroke-width="${0.75 * weight}"`,
		spark: `stroke-width="${4 * weight}" class="spark"`,
		"spark-hidden": `stroke-width="${1.6 * weight}" stroke-dasharray="${4.5 * weight}" class="spark"`,
		squiggle: `stroke-width="${1.7 * weight}"`,
	};
	const paths = Object.entries(attributes).filter(([key]) => groups.has(key)).map(([key, attribute]) => `<path ${attribute} d="${groups.get(key)}"/>`).join("");
	const box = [left - pad, top - pad, right - left + pad * 2, bottom - top + pad * 2].map(Math.round);
	return `<svg class="stone${name ? ` ${name}` : ""}" viewBox="${box.join(" ")}" width="${box[2]}" height="${box[3]}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export function still({ angles = rest, count, mode, seed, size = 1000 }) {
	const canvas = new OffscreenCanvas(size, size);
	const pen = canvas.getContext("2d");
	pen.fillStyle = mode === "dark" ? "#0b0b0c" : "#fff";
	pen.fillRect(0, 0, size, size);
	const stone = ready(seed, count);
	const start = performance.now();
	draw(pen, stone, { accent: "#ff4b1f", angles, ink: mode === "dark" ? "#f3f3f1" : "#0b0b0c", scale: size * 0.36, weight: size / 720, x: size / 2, y: size * 0.54 });
	console.log(performance.now() - start, stone.faces.length, stone.edges.length, stone.ripples.length, toSvg(stone, { angles }).length);
	return canvas;
}
export function sheet({ mode, seeds, size = 480 }) {
	const canvas = new OffscreenCanvas(size * 4, size * Math.ceil(seeds.length / 4));
	const pen = canvas.getContext("2d");
	for (const [index, seed] of seeds.entries()) {
		pen.drawImage(still({ mode, seed, size }), (index % 4) * size, Math.floor(index / 4) * size);
	}
	return canvas;
}

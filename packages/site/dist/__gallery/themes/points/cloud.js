// Thousands of points that hold a shape, step out of the pointer's way, and go back.
import { free, makeContext, makeProgram, seeded, turn } from "../../kits/render/gl.js";

const colors = {
	dark: { heart: [1, 0.56, 0.62], near: [0.97, 0.93, 0.95], page: [0.082, 0.047, 0.086], tints: [[0.98, 0.86, 0.9], [0.84, 0.9, 0.98], [0.97, 0.95, 0.86]] },
	light: { heart: [0.83, 0.1, 0.3], near: [0.27, 0.07, 0.25], page: [0.925, 0.922, 0.933], tints: [[0.36, 0.1, 0.34], [0.2, 0.08, 0.32], [0.45, 0.1, 0.3]] },
};

// Flame, heart and squiggle, about 2.4 tall and centered. Four numbers a point: x, y, z and what it belongs to.
export function shape(count) {
	const random = seeded(17);
	const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(6.2832 * random());
	const points = new Float32Array(count * 4);
	const hearts = Math.floor(count * 0.17);
	const lines = Math.floor(count * 0.07);
	let at = 0;
	const add = (x, y, z, kind) => {
		points.set([x, y, z, kind], at * 4);
		at += 1;
	};
	// The heart: out from its middle until the surface.
	for (let index = 0; index < hearts; index += 1) {
		const up = 2 * random() - 1;
		const around = random() * 6.2832;
		const flat = Math.sqrt(1 - up * up);
		const [dx, dy, dz] = [Math.cos(around) * flat, up, Math.sin(around) * flat];
		let [low, high] = [0, 1.6];
		for (let step = 0; step < 22; step += 1) {
			const r = (low + high) / 2;
			const [x, y, z] = [dx * r, dz * r, dy * r];
			const inside = (x * x + 2.25 * y * y + z * z - 1) ** 3 - x * x * z ** 3 - 0.1125 * y * y * z ** 3 < 0;
			[low, high] = inside ? [r, high] : [low, r];
		}
		const r = low * (random() < 0.75 ? 1 - Math.abs(normal()) * 0.018 : random() ** 0.4);
		add(dx * r * 0.35, dy * r * 0.35 - 0.36, dz * r * 0.42, 1);
	}
	// The squiggle under it, as a ribbon.
	for (let index = 0; index < lines; index += 1) {
		const along = random() * 2 - 1;
		const saw = Math.abs((((along + 1) * 2.5) % 1) * 2 - 1);
		add(along * 0.98 + normal() * 0.012, -1.3 + (saw - 0.5) * 0.19 + normal() * 0.016, normal() * 0.05, 2);
	}
	// The flame: strands that climb and twist around it, then part into tongues that each come to a tip.
	const tongues = [
		{ tall: 1, x: 0.12, z: 0.05 },
		{ tall: 0.8, x: 0.52, z: -0.2 },
		{ tall: 0.7, x: -0.42, z: 0.24 },
		{ tall: 0.52, x: 0.86, z: 0.3 },
		{ tall: 0.5, x: -0.72, z: -0.3 },
	];
	const strands = 168;
	const each = Math.ceil((count - at) / strands);
	for (let index = 0; at < count; index += 1) {
		const strand = index % strands;
		const angle = (strand / strands) * 6.2832;
		// The tallest tongue takes the most strands.
		const pick = (strand * 0.618) % 1;
		const tongue = tongues[pick < 0.42 ? 0 : pick < 0.62 ? 1 : pick < 0.8 ? 2 : pick < 0.9 ? 3 : 4];
		const t = (Math.floor(index / strands) + ((strand * 0.37) % 1)) / each;
		const y = t * tongue.tall;
		const loose = random() < 0.07 ? 0.045 : 0.003;
		const around = angle + y * 3.1 + 0.16 * Math.sin(y * 9 + strand * 0.35);
		const profile = 2.7 * (t * 0.98 + 0.02) ** 0.45 * (1 - t * 0.995) ** 1.28;
		const fold = 1 + 0.16 * Math.cos(3 * around - y * 4) * (0.3 + y);
		const r = 0.84 * profile * fold + normal() * loose;
		const part = Math.max(0, t - 0.42) / 0.58;
		const curl = part * part * (3 - 2 * part);
		const sway = 0.2 * Math.sin(y * 5.6 + tongue.x * 4 - 0.4) * y ** 1.3;
		add(Math.cos(around) * r + tongue.x * curl + sway, -1.12 + y * 2.62, Math.sin(around) * r * 0.9 + tongue.z * curl, 0);
	}
	return points;
}

const vertex = `#version 300 es
precision highp float;
layout(location = 0) in vec4 at; // x and y in canvas pixels, how near from 0 to 1, what it is
layout(location = 1) in float random_;
uniform vec2 size;
uniform float ratio, dark;
uniform vec3 near, heart, tint0, tint1, tint2;
out vec4 color;
out float edge;
void main() {
	gl_Position = vec4(at.xy / size * 2. - 1., 0, 1);
	gl_Position.y *= -1.;
	float close = clamp(at.z, 0., 1.);
	float dot_ = mix(0.7, 1.45, close * close) * mix(0.8, 1.2, random_) * ratio;
	// A few big soft ones, as if out of focus.
	gl_PointSize = max(1.4, dot_ * 1.5) + 1.;
	edge = gl_PointSize;
	vec3 tint = random_ < 0.34 ? tint0 : random_ < 0.67 ? tint1 : tint2;
	vec3 c = mix(tint, near, close * 0.8);
	if (at.w > 0.5 && at.w < 1.5) c = heart;
	float strong = mix(mix(0.16, 0.3, dark), 0.97, mix(close * close, close, dark * 0.6)) * min(1., dot_ * 1.5 / 1.4);
	if (at.w > 0.5) strong = min(1., strong * 1.3 + 0.1);
	color = vec4(c * strong, strong);
}`;
const fragment = `#version 300 es
precision highp float;
in vec4 color;
in float edge;
out vec4 result;
void main() {
	float far = length(gl_PointCoord - 0.5) * edge;
	result = color * smoothstep(edge * 0.5, edge * 0.5 - 1., far);
}`;

export class Cloud {
	constructor(canvas, { count, mode }) {
		this.gl = makeContext(canvas);
		const { gl } = this;
		if (!gl) {
			throw new Error("No WebGL");
		}
		const random = seeded(3);
		Object.assign(this, { canvas, count, home: shape(count), mode });
		this.moved = new Float32Array(count * 6);
		this.random = Float32Array.from({ length: count }, () => random());
		this.shown = new Float32Array(count * 4);
		this.program = makeProgram(gl, fragment, vertex);
		gl.bindVertexArray(gl.createVertexArray());
		this.buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
		gl.bufferData(gl.ARRAY_BUFFER, this.shown.byteLength, gl.DYNAMIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
		const second = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, second);
		gl.bufferData(gl.ARRAY_BUFFER, this.random, gl.STATIC_DRAW);
		gl.enableVertexAttribArray(1);
		gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	}

	resize(width, height, ratio) {
		this.canvas.width = Math.round(width * ratio);
		this.canvas.height = Math.round(height * ratio);
		this.ratio = ratio;
		this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
	}

	// Everything in CSS pixels. `line` is where points gather under some code, and `gathered` how many have gone there, from 0 to 1.
	// Returns whether anything is still moving.
	step({ angles, center, gathered = 0, line, push, scale, seconds, still = false }) {
		const { count, home, moved, random, ratio, shown } = this;
		const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = turn(...angles);
		const pull = 7.5;
		const slow = Math.exp(-3.6 * seconds);
		let most = 0;
		for (let index = 0; index < count; index += 1) {
			const [h, s] = [index * 4, index * 6];
			const [x, y, z, kind] = [home[h], home[h + 1], home[h + 2], home[h + 3]];
			const depth = m2 * x + m5 * y + m8 * z;
			const near = 1 / (1 - depth * 0.13);
			let px = center[0] + (m0 * x + m3 * y + m6 * z) * scale * near;
			let py = center[1] - (m1 * x + m4 * y + m7 * z) * scale * near;
			let close = 0.5 + depth * 0.52;
			let belongs = kind;
			if (line) {
				// Some are always there, and the rest set off one after another.
				const turnOf = random[(index * 7 + 3) % count];
				const start = turnOf < 0.16 ? -1 : (turnOf - 0.16) * 0.6;
				const t = Math.min(1, Math.max(0, (gathered - start) / 0.45));
				const gone = start < 0 ? 1 : t * t * (3 - 2 * t);
				if (gone > 0) {
					const along = random[(index * 13 + 5) % count];
					const off = random[(index * 29 + 11) % count] + random[(index * 31 + 17) % count] + random[(index * 37 + 1) % count] - 1.5;
					const lx = line.x + along * line.width;
					const ly = line.y + Math.sin((along * line.width) / line.wave * 6.2832) * line.tall + off * line.thick;
					const swing = Math.sin(gone * Math.PI) * (turnOf - 0.5) * 260;
					px += (lx - px) * gone + swing;
					py += (ly - py) * gone;
					close += (0.55 + turnOf * 0.35 - close) * gone;
					belongs = gone > 0.5 ? 1 : kind;
				}
			}
			if (!still) {
				let [ox, oy, vx, vy] = [moved[s], moved[s + 1], moved[s + 2], moved[s + 3]];
				if (push && push.strength > 0) {
					const [dx, dy] = [px + ox - push.x, py + oy - push.y];
					const far = Math.hypot(dx, dy);
					if (far < push.reach) {
						const force = ((1 - far / push.reach) ** 1.5) * push.strength * (0.45 + random[index] * 1.1);
						vx += ((dx / (far + 4)) * 2600 * force + push.vx * 2.2 * force) * seconds;
						vy += ((dy / (far + 4)) * 2600 * force + push.vy * 2.2 * force) * seconds;
					}
				}
				vx = (vx - ox * pull * seconds) * slow;
				vy = (vy - oy * pull * seconds) * slow;
				ox += vx * seconds;
				oy += vy * seconds;
				moved[s] = ox;
				moved[s + 1] = oy;
				moved[s + 2] = vx;
				moved[s + 3] = vy;
				most = Math.max(most, Math.abs(ox), Math.abs(oy), Math.abs(vx) * 0.1, Math.abs(vy) * 0.1);
				px += ox;
				py += oy;
			}
			shown[h] = px * ratio;
			shown[h + 1] = py * ratio;
			shown[h + 2] = close;
			shown[h + 3] = belongs;
		}
		if (most < 0.12) {
			moved.fill(0);
		}
		return most >= 0.12;
	}

	draw() {
		const { canvas, gl, mode } = this;
		const look = colors[mode];
		gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.shown);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		this.program.use({ dark: mode === "dark" ? 1 : 0, heart: look.heart, near: look.near, ratio: this.ratio, size: [canvas.width, canvas.height], tint0: look.tints[0], tint1: look.tints[1], tint2: look.tints[2] });
		gl.drawArrays(gl.POINTS, 0, this.count);
	}

	free() {
		free(this.gl);
	}
}

export const rest = [0.1, -0.35, 0];

export function still({ count = 24000, height = 720, mode = "light", page = false, ratio = 2, scale = 235, width = 720 }) {
	const canvas = new OffscreenCanvas(1, 1);
	const cloud = new Cloud(canvas, { count, mode });
	cloud.program.check();
	cloud.resize(width, height, ratio);
	cloud.step({ angles: rest, center: [width / 2, height / 2], scale, seconds: 0, still: true });
	cloud.draw();
	const copy = new OffscreenCanvas(canvas.width, canvas.height);
	const pen = copy.getContext("2d");
	if (page) {
		pen.fillStyle = mode === "light" ? "#ecebee" : "#150c16";
		pen.fillRect(0, 0, copy.width, copy.height);
	}
	pen.drawImage(canvas, 0, 0);
	return copy;
}

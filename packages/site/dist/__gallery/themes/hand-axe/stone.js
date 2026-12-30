// Draws the hand axe: a mesh for its shape, one picture of the surface for each face, and a small studio of soft lights.
// All the light is worked out from the lights below, so the glints slide over the scars as the stone turns.
const base = new URL(".", import.meta.url);

const vertex = `#version 300 es
precision highp float;
in vec4 place; // x, y, z and how thick the stone is there
uniform vec4 turn; // cos and sin around, cos and sin of the lean
uniform vec4 frame; // where the middle goes and how big, in clip space
uniform float side;
out vec2 at;
out vec3 world;
out float thick;
vec3 turned(vec3 p) {
	p = vec3(p.x * turn.x + p.z * turn.y, p.y, p.z * turn.x - p.x * turn.y);
	return vec3(p.x, p.y * turn.z - p.z * turn.w, p.z * turn.z + p.y * turn.w);
}
void main() {
	at = place.xy;
	thick = place.w;
	world = turned(place.xyz);
	float near = 1. / (1. - world.z / 4.2);
	gl_Position = vec4(frame.xy + world.xy * vec2(1, -1) * frame.zw * near, -world.z * 0.8, 1);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 at;
in vec3 world;
in float thick;
uniform sampler2D surface, tones;
uniform vec4 turn;
uniform float side, night;
uniform vec3 key; // toward the main light, which goes most of the way around with whichever face is showing. Shorter when it's dimmer
out vec4 color;

vec3 turned(vec3 p) {
	p = vec3(p.x * turn.x + p.z * turn.y, p.y, p.z * turn.x - p.x * turn.y);
	return vec3(p.x, p.y * turn.z - p.z * turn.w, p.z * turn.z + p.y * turn.w);
}
// A soft-edged rectangle of light, seen in a reflection
float box(vec3 r, vec3 to, float tilt, vec2 size, float soft) {
	vec3 z = normalize(to), x = normalize(cross(vec3(0, 1, 0), z)), y = cross(z, x);
	float ahead = dot(r, z);
	if (ahead <= 0.) return 0.;
	vec2 p = vec2(dot(r, x), dot(r, y)) / ahead;
	p = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * p;
	vec2 edge = smoothstep(size + soft, size - soft, abs(p));
	// Brighter toward one end, as a lamp behind cloth is
	return edge.x * edge.y * smoothstep(0., 0.3, ahead) * (0.62 - 0.38 * clamp(p.y / size.y, -1., 1.));
}
// Everything around the stone. y points down, as it does on the page.
vec3 studio(vec3 r, float rough) {
	vec3 cold = vec3(0.86, 0.94, 1.0), pale = vec3(1.0, 0.985, 0.96);
	if (night > 0.5) {
		vec3 sum = vec3(0.012, 0.015, 0.02);
		sum += cold * 6.5 * length(key) * box(r, key, 0.35, vec2(0.34, 0.72), rough + 0.08);
		sum += cold * 9.0 * box(r, vec3(0.93, -0.12, -0.12), 0.08, vec2(0.26, 1.7), rough + 0.1);
		sum += vec3(0.55, 0.72, 1.0) * 5.0 * box(r, vec3(-0.95, 0.1, -0.22), 0., vec2(0.22, 1.5), rough + 0.1);
		sum += pale * 1.1 * box(r, vec3(0.25, 0.8, 0.55), 0.5, vec2(0.5, 0.2), rough + 0.2);
		return sum;
	}
	float up = 0.5 - 0.5 * r.y;
	// A white room, but dark behind the camera, or the stone would only show a white haze
	vec3 sum = mix(vec3(0.5, 0.55, 0.62), vec3(1.0, 1.02, 1.06), up) * (0.05 + 0.6 * smoothstep(0.9, 0.0, r.z)) * (1. - 0.6 * smoothstep(0.3, 0.8, abs(r.x)) * smoothstep(-0.95, -0.4, r.z));
	// Two black cards stand beside the lamps, as they would for glass on white, so the bright edges have something to end against.
	sum *= 1. - 0.9 * box(r, vec3(0.85, 0.1, 0.5), 0.1, vec2(0.4, 1.8), rough + 0.12);
	sum *= 1. - 0.85 * box(r, vec3(-0.95, 0.15, 0.25), -0.1, vec2(0.3, 1.8), rough + 0.12);
	sum += pale * 11.0 * length(key) * box(r, key, 0.35, vec2(0.42, 0.8), rough + 0.08);
	sum += cold * 8.0 * box(r, vec3(0.92, -0.25, -0.1), 0.06, vec2(0.13, 1.5), rough + 0.06);
	sum += cold * 2.6 * box(r, vec3(0.35, 0.75, 0.6), 0.6, vec2(0.6, 0.22), rough + 0.2);
	return sum;
}
vec3 soft(vec3 n) {
	float lit = max(0., dot(n, key));
	if (night > 0.5) {
		return vec3(0.84, 0.92, 1.0) * lit * 1.3 + vec3(0.8, 0.9, 1.0) * max(0., dot(n, vec3(0.93, -0.3, 0.15))) * 1.1 + vec3(0.5, 0.65, 0.95) * max(0., dot(n, vec3(-0.95, 0.1, 0.0))) * 0.3 + 0.03;
	}
	return vec3(1.0, 0.99, 0.97) * pow(lit, 1.5) * 1.95 + vec3(0.8, 0.9, 1.0) * (max(0., dot(n, vec3(0.92, -0.2, 0.2))) * 0.5 + 0.2 * (0.6 - 0.4 * n.y));
}
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y) * 2. - 1.;
}
float panel(vec2 uv, float which) { return texture(tones, vec2((uv.x + which) / 4., uv.y)).r; }

void main() {
	vec2 uv = vec2((at.x + 0.31) / 0.62, (at.y + 0.515) / 1.03);
	vec2 flat_ = vec2(texture(surface, vec2(uv.x / 2., uv.y)).r, texture(surface, vec2((uv.x + 1.) / 2., uv.y)).r) * 2.008 - 1.004;
	// The grain of the stone, too fine for the picture. It fades where it would be smaller than a pixel.
	float fine = 520., pixel = length(fwidth(at)) * fine;
	vec2 grain = vec2(noise(at * fine), noise(at * fine + 71.)) + vec2(noise(at * fine * 0.43 + 9.), noise(at * fine * 0.43 + 33.));
	// A little deeper than they were struck, so every ripple catches the light
	flat_ *= 1.15;
	flat_ += grain * 0.016 * smoothstep(1.6, 0.4, pixel);
	vec3 n = vec3(flat_, sqrt(max(0.02, 1. - dot(flat_, flat_))) );
	n.z *= side;
	n = normalize(turned(n));
	vec3 v = normalize(vec3(0, 0, 4.2) - world);
	float facing = dot(n, v);
	n = normalize(n + v * max(0., 0.03 - facing));
	facing = max(0.03, facing);

	float open = panel(uv, 0.), crust = panel(uv, 1.), pale = panel(uv, 2.), warm = panel(uv, 3.);
	crust = smoothstep(0.35, 0.65, crust);
	// Dark, cold and a little blue where it's deep, clouded gray where it's pale
	vec3 stone = mix(vec3(0.016, 0.020, 0.026), vec3(0.17, 0.20, 0.225), pale * pale);
	stone *= mix(vec3(0.94, 0.99, 1.06), vec3(1.08, 1.0, 0.9), warm);
	stone = mix(stone, vec3(0.62, 0.65, 0.66), smoothstep(0.7, 1., pale));
	vec3 chalk = vec3(0.80, 0.81, 0.80) * (0.75 + 0.25 * open);

	vec3 lit = soft(n) * open;
	vec3 body = stone * lit;
	// Light gets a little way in, and through where the edge is thin.
	float thin = exp(-thick * 110.);
	vec3 behind = night > 0.5 ? vec3(0.10, 0.15, 0.2) : vec3(0.34, 0.40, 0.45);
	body += behind * thin * (0.35 + 0.65 * pow(1. - facing, 1.5));
	body += vec3(0.05, 0.065, 0.08) * exp(-thick * 40.) * lit;

	vec3 r = reflect(-v, n);
	float fresnel = 0.045 + 0.955 * pow(1. - facing, 5.);
	float seen = clamp(pow(facing + open, 3.) - 1. + open, 0., 1.);
	vec3 shine = studio(r, 0.05) * fresnel * 0.8 + studio(r, 0.42) * fresnel * 0.55;
	vec3 sum = body + shine * seen;
	sum = mix(sum, chalk * (soft(n) * (night > 0.5 ? 0.62 : 0.6) + (night > 0.5 ? 0.02 : 0.22)) * open, crust);

	sum *= night > 0.5 ? 1.0 : 1.0;
	sum = sum * (2.51 * sum + 0.03) / (sum * (2.43 * sum + 0.59) + 0.14);
	color = vec4(pow(clamp(sum, 0., 1.), vec3(1. / 2.2)), 1);
}`;

async function load(name) {
	const response = await fetch(new URL(name, base));
	if (!response.ok) {
		throw new Error(`${name} gave HTTP ${response.status}`);
	}
	return response;
}

function build(gl, shape) {
	const [rows, columns] = shape;
	const stride = 3 + columns * 2;
	const unpack = (value) => value / 52000;
	const points = new Float32Array(rows * columns * 2 * 4);
	const triangles = new Uint32Array((rows - 1) * (columns - 1) * 2 * 6);
	let put = 0;
	let next = 0;
	for (const face of [0, 1]) {
		const start = face * rows * columns;
		for (let row = 0; row < rows; row += 1) {
			const from = 4 + row * stride;
			const [y, left, right] = [unpack(shape[from]), unpack(shape[from + 1]), unpack(shape[from + 2])];
			for (let column = 0; column < columns; column += 1) {
				const across = 0.5 - 0.5 * Math.cos((Math.PI * column) / (columns - 1));
				const [front, back] = [0, 1].map((side) => unpack(shape[from + 3 + side * columns + column]));
				points.set([left + (right - left) * across, y, face ? back : front, front - back], put);
				put += 4;
				if (row < rows - 1 && column < columns - 1) {
					const a = start + row * columns + column;
					const [b, c, d] = [a + 1, a + columns, a + columns + 1];
					triangles.set(face ? [a, b, c, b, d, c] : [a, c, b, b, c, d], next);
					next += 6;
				}
			}
		}
	}
	const buffer = (kind, data) => {
		gl.bindBuffer(kind, gl.createBuffer());
		gl.bufferData(kind, data, gl.STATIC_DRAW);
	};
	buffer(gl.ARRAY_BUFFER, points);
	buffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
	return triangles.length / 2;
}

// Gives back draw({ angle, height, lean, light, size, x, y }), in CSS pixels, or undefined where there's no WebGL.
export async function createStone(canvas, { mode, options = {} }) {
	const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, ...options });
	if (!gl) {
		return;
	}
	const [shape, ...pictures] = await Promise.all([
		load("stone.bin").then((response) => response.arrayBuffer()),
		...["front.webp", "back.webp", "front-tone.webp", "back-tone.webp"].map((name) => load(name).then((response) => response.blob()).then((blob) => createImageBitmap(blob, { colorSpaceConversion: "none" }))),
	]);
	const program = gl.createProgram();
	for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
		const shader = gl.createShader(kind);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.bindAttribLocation(program, 0, "place");
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) || gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)).join("\n"));
	}
	gl.useProgram(program);
	const count = build(gl, new Int16Array(shape));
	const textures = pictures.map((picture) => {
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture);
		gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		picture.close();
		return texture;
	});
	const uniform = Object.fromEntries(["turn", "frame", "side", "key", "night"].map((name) => [name, gl.getUniformLocation(program, name)]));
	gl.uniform1i(gl.getUniformLocation(program, "tones"), 1);
	gl.uniform1f(uniform.night, mode === "dark" ? 1 : 0);
	gl.enable(gl.DEPTH_TEST);
	gl.enable(gl.CULL_FACE);
	gl.clearColor(0, 0, 0, 0);
	return ({ angle = 0, height, lean = 0, light = [0, 0], size = [canvas.clientWidth, canvas.clientHeight], x, y }) => {
		const [clientWidth, clientHeight] = size;
		const { height: tall, width: wide } = canvas;
		gl.viewport(0, 0, wide, tall);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		gl.uniform4f(uniform.turn, Math.cos(angle), Math.sin(angle), Math.cos(lean), Math.sin(lean));
		gl.uniform4f(uniform.frame, (x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2, (height / clientWidth) * 2, (height / clientHeight) * 2);
		for (const face of [0, 1]) {
			gl.activeTexture(gl.TEXTURE1);
			gl.bindTexture(gl.TEXTURE_2D, textures[face + 2]);
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, textures[face]);
			gl.uniform1f(uniform.side, face ? -1 : 1);
			// How far this face has turned away from you, either way. Its light follows, so it always rakes across the scars.
			// Past side on, it dims, and the last sliver of a face goes dark against the other one.
			const away = Math.atan2(face ? -Math.sin(angle) : Math.sin(angle), face ? -Math.cos(angle) : Math.cos(angle)) - 0.3;
			const follow = away * (away < 0 ? 0.45 : 0.8);
			const [cos, sin] = [Math.cos(follow), Math.sin(follow)];
			const from = [-0.62 + light[0] * 0.5, -0.62 + light[1] * 0.4, 0.62];
			const to = [from[0] * cos + from[2] * sin, from[1], from[2] * cos - from[0] * sin];
			const past = Math.min(1, Math.max(0, (Math.cos(away + 0.3) + 0.45) / 0.65));
			const long = Math.hypot(...to) / (0.4 + 0.6 * past * past * (3 - 2 * past));
			gl.uniform3f(uniform.key, to[0] / long, to[1] / long, to[2] / long);
			gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, face * count * 4);
		}
	};
}

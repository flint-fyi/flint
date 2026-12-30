// A convex stone of glass with fire in it, traced through its facets, and the light it casts on the page behind it.
import { free, makeContext, makeProgram, makeTarget, seeded, turn } from "../../kits/render/gl.js";

const COUNT = 26;

// Each facet is a plane: a stone broken off at an angle, longer than it's wide.
export function facets(seed = 11) {
	const random = seeded(seed);
	const planes = [];
	for (let index = 0; index < COUNT; index += 1) {
		const z = 1 - (2 * index + 1) / COUNT;
		const around = index * 2.399963 + (random() - 0.5) * 0.9;
		const flat = Math.sqrt(1 - z * z);
		let normal = [Math.cos(around) * flat, Math.sin(around) * flat, z + (random() - 0.5) * 0.25];
		const length = Math.hypot(...normal);
		normal = normal.map((part) => part / length);
		// Support distance of an ellipsoid, cut a little deeper here and there.
		const reach = Math.hypot(normal[0] * 0.84, normal[1] * 1.34, normal[2] * 0.7);
		planes.push(...normal, reach * (0.74 + random() * 0.24));
	}
	return new Float32Array(planes);
}

const stone = `
#define COUNT ${COUNT}
uniform vec4 planes[COUNT];
uniform mat3 turned;
uniform float dark;
const float FLOOR = -1.02;
const float SPAN = 3.6;
const vec3 LIGHT = normalize(vec3(-0.62, 0.66, 0.8));

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

float noise(vec3 p) {
	vec3 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	vec2 e = vec2(0, 1);
	#define H(o) fract(sin(dot(i + o, vec3(127.1, 311.7, 74.7))) * 43758.5453)
	return mix(mix(mix(H(e.xxx), H(e.yxx), f.x), mix(H(e.xyx), H(e.yyx), f.x), f.y),
		mix(mix(H(e.xxy), H(e.yxy), f.x), mix(H(e.xyy), H(e.yyy), f.x), f.y), f.z);
}

// Where a ray from outside goes in. x: distance or -1, y: which facet.
vec2 enter(vec3 o, vec3 d) {
	float near = -1e3, far = 1e3, which = 0.;
	for (int i = 0; i < COUNT; i++) {
		float facing = dot(planes[i].xyz, d);
		float t = (planes[i].w - dot(planes[i].xyz, o)) / facing;
		if (facing < 0.) { if (t > near) { near = t; which = float(i); } }
		else far = min(far, t);
	}
	return near < far && near > 0. ? vec2(near, which) : vec2(-1);
}

// Where a ray from inside comes out.
vec2 leave(vec3 o, vec3 d) {
	float far = 1e3, which = 0.;
	for (int i = 0; i < COUNT; i++) {
		float facing = dot(planes[i].xyz, d);
		if (facing > 1e-4) {
			float t = (planes[i].w - dot(planes[i].xyz, o)) / facing;
			if (t < far) { far = t; which = float(i); }
		}
	}
	return vec2(max(far, 0.), which);
}

// Each facet is slightly hollow and rippled, the way flint breaks, and rounds off at its edges.
vec3 surface(vec3 p, int which) {
	vec3 n = planes[which].xyz;
	float nearest = 1e3; vec3 other = n;
	for (int i = 0; i < COUNT; i++) {
		if (i == which) continue;
		float gap = (planes[i].w - dot(planes[i].xyz, p)) / max(0.05, sqrt(1. - pow(dot(planes[i].xyz, n), 2.)));
		if (gap < nearest) { nearest = gap; other = planes[i].xyz; }
	}
	vec3 side = normalize(cross(n, vec3(0.31, 0.62, 0.71)));
	vec3 struck = n * planes[which].w + side * (0.75 + 0.3 * sin(float(which) * 2.7));
	vec3 away = p - struck;
	float far = length(away);
	vec3 bent = n + 0.16 * away / max(far, 0.2) * (far - 0.75);
	bent += away / far * 0.035 * sin(far * 34. + float(which)) * smoothstep(1.5, 0.3, far);
	return normalize(mix(normalize(n + other * 0.9), bent, smoothstep(0., 0.022, nearest)));
}

float fresnel(float cosine) { return 0.045 + 0.955 * pow(1. - clamp(cosine, 0., 1.), 5.); }

// How much fire there is at a point in the stone: thin sheets that lean and curl upward.
float fire(vec3 p) {
	vec3 q = p * vec3(1.5, 0.95, 1.5);
	q.x += 0.5 * sin(p.y * 2.1 + 0.6) + 0.12 * sin(p.y * 6. + p.z * 3.);
	float warp = noise(q * 1.7 + vec3(0, -1.3, 2.));
	float sheet = abs(noise(q * 2.3 + warp * 1.9) - 0.5) * 2.;
	float body = 1. - smoothstep(0.15, 0.95, length(vec2(q.x, q.z * 1.1)) * (0.8 + 0.6 * smoothstep(-0.9, 1.1, p.y)));
	body *= smoothstep(-1.15, -0.6, p.y) * smoothstep(1.2, 0.2, p.y);
	return body * pow(1. - sheet, 5.) * 1.6 + body * body * 0.2;
}
vec3 heat(float amount) {
	return mix(mix(vec3(0.75, 0.03, 0.09), vec3(1., 0.3, 0.03), smoothstep(0.1, 0.5, amount)), vec3(1., 0.8, 0.36), smoothstep(0.45, 1.1, amount));
}
`;

// One point per photon: through the stone, and onto the page.
const photonVertex = `#version 300 es
precision highp float;
${stone}
uniform float side;
uniform float grain;
out vec3 light;
void main() {
	int id = gl_VertexID;
	vec2 cell = vec2(id % int(side), id / int(side));
	vec2 at = (cell + vec2(hash(cell + grain), hash(cell.yx + 7.3 + grain))) / side * 2. - 1.;
	vec3 u = normalize(cross(LIGHT, vec3(0, 1, 0))), v = cross(u, LIGHT);
	vec3 o = LIGHT * 5. + (u * at.x + v * at.y) * 1.5;
	vec3 d = -LIGHT;
	float wave = hash(cell * 1.7 + 3.1 + grain);
	light = clamp(1.6 - abs(wave * 4. - vec3(0.7, 2., 3.3)), 0., 1.) * 1.15;
	float ior = 1.46 + wave * 0.075;
	o = o * turned; d = d * turned;
	gl_Position = vec4(4, 4, 0, 1);
	gl_PointSize = 2.;
	vec2 hit = enter(o, d);
	if (hit.x < 0.) return;
	o += d * hit.x;
	vec3 n = surface(o, int(hit.y));
	if (dot(n, d) > 0.) return;
	light *= 1. - fresnel(-dot(n, d));
	d = refract(d, n, 1. / ior);
	for (int bounce = 0; bounce < 4; bounce++) {
		hit = leave(o, d);
		float flame = fire(o + d * hit.x * 0.35) + fire(o + d * hit.x * 0.65);
		light *= mix(vec3(1), heat(0.2 + flame) * 2.2, min(1., 0.35 + flame)) * exp(-hit.x * 0.25);
		o += d * hit.x;
		n = surface(o, int(hit.y));
		vec3 through = refract(d, -n, ior);
		if (dot(through, through) > 0.) {
			light *= 1. - fresnel(dot(through, n));
			o = turned * o; d = turned * through;
			if (d.z > -0.05) return;
			vec3 landed = o + d * (FLOOR - o.z) / d.z;
			gl_Position = vec4(landed.xy / SPAN, 0, 1);
			return;
		}
		d = reflect(d, -n);
	}
}`;

const photonFragment = `#version 300 es
precision highp float;
in vec3 light;
out vec4 color;
void main() { color = vec4(light, 1); }`;

const picture = `#version 300 es
precision highp float;
${stone}
uniform sampler2D thrown;
uniform vec4 view; // center in pixels, pixels to a unit, height
uniform vec3 page;
uniform float energy;
uniform vec2 jitter;
uniform vec2 size;
uniform vec4 only; // left, bottom, right, top of a part of the thrown light to show on its own
out vec4 color;

vec3 cast_(vec2 p) {
	vec2 uv = p / SPAN * 0.5 + 0.5;
	vec3 sum = vec3(0);
	float step_ = 1. / float(textureSize(thrown, 0).x);
	for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sum += texture(thrown, uv + vec2(x, y) * step_).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.);
	return sum / 16. * energy;
}

vec3 floor_(vec2 p, bool close) {
	vec3 o = vec3(p, FLOOR);
	float shade = 0.;
	int count = close ? 6 : 2;
	bool alone = only.z > only.x;
	if (alone) count = 0;
	for (int i = 0; i < count; i++) {
		float a = (float(i) + hash(gl_FragCoord.xy + jitter * 91.)) / float(count) * 6.283;
		vec3 l = normalize(LIGHT + vec3(cos(a), sin(a), 0) * 0.09 * sqrt(hash(gl_FragCoord.yx + float(i) + jitter * 57.)));
		if (enter(o * turned, l * turned).x > 0.) shade += 1. / float(count);
	}
	vec3 light = cast_(p);
	// Stands in for the dark the stone makes where it nearly touches the page.
	float contact = alone ? 0. : exp(-pow(length((p - vec2(0.12, -0.12)) / vec2(0.86, 1.1)), 6.)) * 0.3;
	float strong = max(light.r, max(light.g, light.b));
	if (dark > 0.5) return page * (1. - 0.75 * shade) * (1. - contact) + light * vec3(0.95, 0.9, 0.85) * 0.62;
	vec3 hue = light / max(strong, 1e-4);
	vec3 base = page * (1. - vec3(0.36, 0.34, 0.31) * shade) * (1. - contact);
	return mix(base, mix(hue, vec3(1), 0.12), 1. - exp(-strong * 1.05));
}

// The room: daylight from a big window and white walls, or two long lamps in the dark.
vec3 room(vec3 d) {
	float window = smoothstep(0.62, 0.72, dot(d, LIGHT));
	float bar = smoothstep(0.03, 0.0, abs(d.x * 0.8 + d.y * 0.35 - 0.62)) * smoothstep(0.0, 0.25, d.z);
	if (dark > 0.5) {
		vec3 base = mix(vec3(0.012, 0.016, 0.02), vec3(0.11, 0.14, 0.17), smoothstep(-0.2, 1., d.y * 0.6 + d.z * 0.4));
		return base + window * vec3(1.5, 1.6, 1.7) + bar * vec3(1.1, 1.25, 1.4) + smoothstep(0.05, 0., abs(d.x + 0.86)) * vec3(0.6, 0.8, 1.);
	}
	float wall = 0.62 + 0.38 * smoothstep(-0.5, 0.7, d.y + d.z * 0.5);
	float card = smoothstep(0.12, 0.05, abs(d.x - 0.35 - d.y * 0.3)) * 0.6;
	return vec3(1.02, 1.01, 1.) * (wall - card) + window * 1.3 + bar;
}

// Big soft lights, far brighter than the room, so they show as sheen on a facet that faces them.
vec3 lamps(vec3 d) {
	float above = smoothstep(0.05, 0.75, dot(d, normalize(vec3(-0.35, 0.75, 0.55)))) * smoothstep(-0.55, -0.35, d.x);
	float side = smoothstep(0.52, 0.8, dot(d, normalize(vec3(0.85, 0.1, 0.5)))) * (0.6 + 0.4 * smoothstep(-0.1, 0.1, sin(d.y * 14.)));
	return dark > 0.5 ? vec3(0.8, 0.95, 1.1) * (above * 2.6 + side * 3.4) : vec3(1., 0.99, 0.97) * (above * 7. + side * 4.5);
}

vec3 outside(vec3 o, vec3 d) {
	o = turned * o; d = turned * d;
	if (d.z < -0.03) {
		vec2 p = o.xy + d.xy * (FLOOR - o.z) / d.z;
		return mix(floor_(p, false), dark > 0.5 ? page * 0.6 : page, smoothstep(2., 3.4, length(p)));
	}
	return room(d);
}

vec3 trace(vec3 o, vec3 d, vec2 hit) {
	vec3 result = vec3(0), left = vec3(1);
	vec3 p = o + d * hit.x;
	vec3 n = surface(p, int(hit.y));
	float cosine = max(0., -dot(n, d));
	float mirror = fresnel(cosine);
	vec3 bounced = turned * reflect(d, n);
	result += (room(bounced) + lamps(bounced)) * mirror;
	left *= 1. - mirror;
	d = refract(d, n, 1. / 1.5);
	vec3 smoke = dark > 0.5 ? vec3(0.32, 0.22, 0.2) : vec3(0.95, 1.12, 1.2);
	for (int bounce = 0; bounce < 6; bounce++) {
		hit = leave(p, d);
		// The fire on the way.
		const int steps = 9;
		float size_ = hit.x / float(steps);
		float start = hash(gl_FragCoord.xy * 0.71 + float(bounce) + jitter * 33.);
		vec3 seen = left;
		for (int i = 0; i < steps; i++) {
			vec3 q = p + d * size_ * (float(i) + start);
			float amount = fire(q);
			result += seen * heat(amount) * amount * size_ * (dark > 0.5 ? 4.6 : 5.4);
			seen *= exp(-(smoke + amount * 0.6) * size_);
		}
		left = seen;
		p += d * hit.x;
		n = surface(p, int(hit.y));
		vec3 through = refract(d, -n, 1.5);
		float back = 1.;
		if (dot(through, through) > 0.) {
			back = fresnel(dot(through, n));
			vec3 red = refract(d, -n, 1.47), blue = refract(d, -n, 1.535);
			vec3 beyond = outside(p, through);
			if (bounce < 2) {
				if (dot(red, red) > 0.) beyond.r = outside(p, red).r;
				if (dot(blue, blue) > 0.) beyond.b = outside(p, blue).b;
			}
			result += left * (1. - back) * beyond;
		}
		left *= back;
		if (max(left.r, max(left.g, left.b)) < 0.02) break;
		d = reflect(d, -n);
	}
	return result;
}

void main() {
	vec2 at = (gl_FragCoord.xy + jitter - view.xy) / view.z;
	vec3 o = vec3(0.35, 0.2, 7.5);
	vec3 d = normalize(vec3(at, 0) - o);
	vec3 result;
	vec2 hit = enter(o * turned, d * turned);
	if (only.z > only.x) {
		result = floor_(mix(only.xy, only.zw, (gl_FragCoord.xy + jitter) / size), true);
	} else if (hit.x > 0.) {
		result = trace(o * turned, d * turned, hit);
		result = dark > 0.5 ? result : min(result, vec3(3));
		vec3 over = max(result - 0.75, 0.);
		result = min(result, 0.75) + over / (1. + over * 2.6);
	} else {
		vec2 p = o.xy + d.xy * (FLOOR - o.z) / d.z;
		result = floor_(p, true);
		// Exactly the page's own color well before the canvas ends.
		vec2 px = gl_FragCoord.xy, room_ = min(px, size - px);
		result = mix(page, result, smoothstep(0., 0.14 * size.y, min(room_.x, room_.y)));
	}
	color = vec4(result, 1);
}`;

const show = `#version 300 es
precision highp float;
uniform sampler2D sum;
uniform float count;
out vec4 color;
void main() {
	vec3 c = texelFetch(sum, ivec2(gl_FragCoord.xy), 0).rgb / count;
	c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.;
	color = vec4(c, 1);
}`;

export const pages = { dark: [0.043, 0.055, 0.067], light: [0.984, 0.98, 0.976] };
export const rest = [-0.2, -0.6, -0.4];

export class Glass {
	constructor(canvas, { center = [0.5, 0.5], mode, only = [0, 0, 0, 0], photons = 420, scale = 0.33, seed }) {
		this.canvas = canvas;
		this.gl = makeContext(canvas, { alpha: false });
		this.options = { center, mode, only, photons, scale };
		const { gl } = this;
		if (!gl || !gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("EXT_float_blend")) {
			throw new Error("No WebGL");
		}
		gl.getExtension("OES_texture_float_linear");
		this.photons = makeProgram(gl, photonFragment, photonVertex);
		this.picture = makeProgram(gl, picture);
		this.show = makeProgram(gl, show);
		this.cast = makeTarget(gl, 640, 640);
		this.planes = facets(seed);
		gl.bindVertexArray(gl.createVertexArray());
		this.count = 0;
	}

	check() {
		this.photons.check();
		this.picture.check();
		this.show.check();
	}

	resize(width, height) {
		const { gl } = this;
		if (this.sum?.width === width && this.sum.height === height) {
			return;
		}
		if (this.sum) {
			gl.deleteTexture(this.sum.texture);
			gl.deleteFramebuffer(this.sum.buffer);
		}
		this.canvas.width = width;
		this.canvas.height = height;
		this.sum = makeTarget(gl, width, height, { filter: gl.NEAREST, format: gl.RGBA32F });
		this.count = 0;
	}

	// Draws over what's there when nothing has turned, so a stone that has stopped gets smoother.
	draw(angles, { more = false } = {}) {
		const { gl, options } = this;
		const { height, width } = this.canvas;
		const dark = options.mode === "dark" ? 1 : 0;
		const shared = { dark, planes: this.planes, turned: turn(...angles) };
		this.count = more ? this.count + 1 : 1;
		const jitter = [0, 1].map((axis) => ((this.count * [0.7548776662, 0.5698402909][axis]) % 1) - 0.5);

		gl.bindFramebuffer(gl.FRAMEBUFFER, this.cast.buffer);
		gl.viewport(0, 0, this.cast.width, this.cast.height);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		this.photons.use({ ...shared, grain: this.count % 97, side: options.photons });
		gl.drawArrays(gl.POINTS, 0, options.photons ** 2);

		gl.bindFramebuffer(gl.FRAMEBUFFER, this.sum.buffer);
		gl.viewport(0, 0, width, height);
		if (this.count === 1) {
			gl.disable(gl.BLEND);
		}
		gl.bindTexture(gl.TEXTURE_2D, this.cast.texture);
		// Light on one of the cast's pixels when there's no stone in the way is 1.
		const perPixel = (options.photons / 3) ** 2 * (7.2 / this.cast.width) ** 2 * 4;
		this.picture.use({ ...shared, thrown: { unit: 0 }, energy: 1.5 / perPixel, jitter, only: options.only, page: pages[options.mode], size: [width, height], view: [width * options.center[0], height * (1 - options.center[1]), height * options.scale, height] });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.disable(gl.BLEND);

		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.bindTexture(gl.TEXTURE_2D, this.sum.texture);
		this.show.use({ count: this.count, sum: { unit: 0 } });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	free() {
		free(this.gl);
	}
}

export async function still({ angles = rest, height = 900, mode = "light", passes = 48, width = 1000, ...options }) {
	const canvas = new OffscreenCanvas(width, height);
	const glass = new Glass(canvas, { mode, ...options });
	glass.check();
	glass.resize(width, height);
	for (let pass = 0; pass < passes; pass += 1) {
		glass.draw(angles, { more: pass > 0 });
		glass.gl.finish();
	}
	const copy = new OffscreenCanvas(width, height);
	copy.getContext("2d").drawImage(canvas, 0, 0);
	return copy;
}
export async function sheet({ seeds, poses, mode }) {
	const canvas = new OffscreenCanvas(420 * poses.length, 420 * seeds.length);
	const pen = canvas.getContext("2d");
	for (const [row, seed] of seeds.entries()) {
		for (const [column, angles] of poses.entries()) {
			pen.drawImage(await still({ angles, center: [0.45, 0.47], height: 420, mode, passes: 12, scale: 0.31, seed, width: 420 }), column * 420, row * 420);
		}
	}
	return canvas;
}

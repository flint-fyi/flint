// The picture behind Dither: a broken flint nodule with a flame off its edge, in one tone. Only used to make the image, never on the site.
import { makeContext, makeProgram, makeTarget, seeded } from "./gl.js";

const shader = `#version 300 es
precision highp float;
uniform vec2 size, jitter;
uniform float dark, pass;
uniform vec4 scoops[18];
out vec4 color;

uint seed;
float random() { seed = seed * 747796405u + 2891336453u; uint word = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; word = (word >> 22u) ^ word; return float(word) / 4294967296.; }
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
	vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
	return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
		mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * 0.5 + noise(p * 2.1 + 3.) * 0.27 + noise(p * 4.3 + 9.) * 0.15 + noise(p * 9.1) * 0.08; }

const float GROUND = -0.98;
// How near a point is to a ridge between two scars, where the stone is thin and catches light.
float ridge;
// x: distance, y: 0 ground, 1 crust, 2 broken flint
vec2 scene(vec3 p) {
	vec3 q = p;
	float lump = 0.2 * (noise(p * 1.1 + 5.) - 0.5) + 0.1 * (noise(p * 2.6) - 0.5);
	float body = (length(q / vec3(2.15, 1.0, 1.25)) - 1.) * 1.0 - lump;
	float crust = body - 0.02 * fbm(p * 9.) ;
	float inside = -10., second = -10.;
	for (int i = 0; i < 18; i++) {
		vec4 s = scoops[i];
		float far = length(p - s.xyz);
		vec3 struck = s.xyz + normalize(vec3(-s.x * 0.4, 1.2 - s.y, 0.4)) * s.w;
		float away = length(p - struck);
		float ripple = 0.0085 * sin(away * 38. + 2. * sin(away * 7.)) * smoothstep(1.7, 0.3, away);
		float cut = s.w + ripple - far;
		if (cut > inside) { second = inside; inside = cut; } else second = max(second, cut);
	}
	float d = max(crust, inside);
	ridge = inside > crust ? min(inside - second, (inside - crust) * 1.3) : 1.;
	vec2 result = vec2(d * 0.72, inside > crust - 0.004 ? 2. : 1.);
	float ground = p.y - GROUND;
	return ground < result.x ? vec2(ground, 0.) : result;
}
vec3 slope(vec3 p) {
	vec2 e = vec2(0.0012, -0.0012);
	return normalize(e.xyy * scene(p + e.xyy).x + e.yyx * scene(p + e.yyx).x + e.yxy * scene(p + e.yxy).x + e.xxx * scene(p + e.xxx).x);
}
float march(vec3 o, vec3 d, float far) {
	float t = 0.;
	for (int i = 0; i < 150; i++) {
		float s = scene(o + d * t).x;
		if (s < 0.0007 * (1. + t)) return t;
		t += s;
		if (t > far) break;
	}
	return -1.;
}
vec3 around(vec3 n) {
	float a = random() * 6.2832, z = random() * 2. - 1.;
	return normalize(n + vec3(sqrt(1. - z * z) * vec2(cos(a), sin(a)), z));
}
const vec3 EDGE = vec3(0.15, 1.05, -0.35);
float sky(vec3 d) { return dark > 0.5 ? 0.05 + 0.3 * smoothstep(0.2, -0.9, d.x) * smoothstep(-0.1, 0.5, d.y) : 0.55 + 0.5 * smoothstep(-0.2, 1., d.y) - 0.3 * d.x; }
float paint(vec3 p, float kind) { return kind < 0.5 ? 0.92 : kind < 1.5 ? 0.62 + 0.36 * fbm(p * 7.) : 0.07 + 0.07 * noise(p * 1.8 + 3.); }

// Light that reaches a point straight from the sun, and from the fire.
float lit(vec3 p, vec3 n) {
	vec3 sun = normalize((dark > 0.5 ? vec3(-0.95, 0.5, 0.3) : vec3(-0.75, 0.85, 0.75)) + 0.09 * (vec3(random(), random(), random()) - 0.5) * 2.);
	float light = 0.;
	float facing = dot(n, sun);
	if (facing > 0. && march(p + n * 0.004, sun, 8.) < 0.) light += facing * (dark > 0.5 ? 0.16 : 1.55);
	vec3 at = EDGE + vec3(0.75 * (random() - 0.4), 1.7 * random() + 0.1, 0.3 * (random() - 0.2)) - p;
	float far = dot(at, at);
	facing = dot(n, normalize(at));
	if (facing > 0. && march(p + n * 0.004, normalize(at), sqrt(far) - 0.05) < 0.) light += facing * (dark > 0.5 ? 2.3 : 0.12) / (0.35 + far);
	return light;
}

float trace(vec3 o, vec3 d) {
	float result = 0., left = 1.;
	for (int bounce = 0; bounce < 3; bounce++) {
		float t = march(o, d, 16.);
		if (t < 0.) return result + left * (bounce == 0 ? -1. : sky(d));
		vec3 p = o + d * t;
		float kind = scene(p).y;
		vec3 n = slope(p);
		if (kind > 1.5) {
			float shine = 0.05 + 0.95 * pow(1. - max(0., -dot(n, d)), 5.);
			if (random() < 0.18 + shine * 0.5) {
				left *= shine / (0.18 + shine * 0.5) * 2.2;
				d = normalize(reflect(d, n) + 0.05 * (vec3(random(), random(), random()) - 0.5));
				o = p + n * 0.005;
				vec3 sun = normalize(dark > 0.5 ? vec3(-0.95, 0.5, 0.3) : vec3(-0.75, 0.85, 0.75));
				result += left * (smoothstep(0.86, 0.98, dot(d, sun)) + 0.5 * smoothstep(0.25, 0.9, dot(d, normalize(vec3(-0.5, 0.8, 0.6))))) * (dark > 0.5 ? 1.2 : 6.) * (march(o, d, 8.) < 0. ? 1. : 0.);
				vec3 fire = normalize(EDGE + vec3(0.1, 0.8, 0) - p);
				result += left * smoothstep(0.6, 0.97, dot(d, fire)) * (dark > 0.5 ? 1.5 : 0.);
				continue;
			}
			left /= 0.82;
		}
		left *= paint(p, kind);
		result += left * lit(p, n);
		o = p + n * 0.004;
		d = around(n);
	}
	return result;
}

// Tongues that lean and curl, hottest along their middles. x, y from the foot of the flame.
float flame(vec2 q) {
	if (q.y < -0.3 || q.y > 3.4) return 0.;
	vec3 w = vec3(q.x * 1.25, q.y * 0.8 - 2., 3.);
	q.x += (noise(w) - 0.5) * 0.5 * smoothstep(0., 1.6, q.y) + (noise(w * 2.6 + 7.) - 0.5) * 0.22 * smoothstep(0.1, 1., q.y);
	float hot = 0.;
	// foot, height, width, lean, sway
	#define TONGUE(foot, tall, wide, lean, sway) { float t = (q.y + 0.3) / (tall + 0.3); if (t < 1.) { \
		float middle = foot + lean * t * t + sway * sin(t * 5.2 + foot * 3.) * t; \
		float half_ = wide * pow(1. - t, 0.72) * (0.72 + 1.1 * t * (1. - t)) + 0.012; \
		float e = 1. - abs(q.x - middle) / half_; \
		if (e > 0.) { float inner = pow(e, 0.8) * (1. - 0.55 * t); hot = 1. - (1. - hot) * (1. - clamp(inner, 0., 1.) * 0.9); } } }
	TONGUE(-0.66, 0.6, 0.22, 0.05, 0.12)
	TONGUE(-0.36, 1.3, 0.4, 0.12, -0.24)
	TONGUE(0.04, 2.08, 0.62, 0.5, 0.34)
	TONGUE(0.46, 1.42, 0.42, 0.62, -0.2)
	TONGUE(0.78, 0.7, 0.24, 0.42, 0.08)
	// A lick that has come away.
	{ vec2 a = q - vec2(1.12, 1.62); a.x += 0.2 * a.y * a.y - 0.18 * a.y; float e = 1. - length(a / vec2(0.1 * (1.1 - a.y * 1.6), 0.28)); if (e > 0.) hot = max(hot, e * 0.75); }
	// Fine streaks, as in a long look at a fire.
	hot *= 0.86 + 0.28 * noise(vec3(q.x * 9. + 2. * noise(vec3(q * 1.6, 1.)), q.y * 1.1, 6.));
	return hot;
}

void main() {
	seed = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(pass) * 26699u + 1u;
	random(); random();
	vec2 at = (gl_FragCoord.xy + jitter - vec2(size.x * 0.685, size.y * 0.315)) / size.y * 4.15;
	vec3 o = vec3(-0.5, 1.6, 9.), look = normalize(vec3(0., -0.02, 0.) - o);
	vec3 side = normalize(cross(look, vec3(0, 1, 0))), up = cross(side, look);
	vec3 d = normalize(look * 9.1 + side * at.x + up * at.y);
	float tone = trace(o, d);
	bool sky_ = tone < 0.;
	float paper = dark > 0.5 ? 0. : 1.;
	// The ground meets the page without a horizon.
	float ground = march(o, d, 16.);
	vec3 p = o + d * ground;
	bool floor_ = !sky_ && scene(p).y < 0.5;
	if (sky_) tone = paper;
	if (floor_) {
		float clear = dark > 0.5 ? tone * 0.55 * smoothstep(5.5, 0.6, length(p.xz * vec2(0.8, 1.) - vec2(-0.6, 0.6))) : min(1., tone / 2.05);
		float far = smoothstep(-6., 0.4, p.z);
		tone = mix(paper, clear, dark > 0.5 ? far : far);
		if (dark < 0.5) tone = mix(tone, tone * 0.9, smoothstep(0.2, 3.5, p.z));
	} else if (!sky_) {
		scene(p);
		float thin = 1. - smoothstep(0.008, 0.026, ridge);
		vec3 n = slope(p);
		if (dark > 0.5) {
			tone = pow(tone * 1.5, 1.35);
			if (scene(p).y > 1.5) tone = 0.34 * (1. - exp(-tone * 3.2));
			tone += thin * (0.12 + 0.9 * smoothstep(2.2, 0.2, length(p - EDGE)) * 0.7 + 0.5 * smoothstep(-1.2, -2.1, p.x));
		} else {
			tone = 1. - exp(-tone * 0.92);
			if (scene(p).y > 1.5) tone = clamp((tone - 0.2) * 1.75 + 0.35 * dot(n, normalize(vec3(-0.6, 0.55, 0.4))) + 0.02, 0.02, 0.95);
			else tone = min(tone * 1.12, 0.97);
			tone = mix(tone, 0.97, thin * 0.9);
		}
	}
	// The flame stands on the edge, in front of what's behind it.
	bool hidden = !sky_ && !floor_ && p.z > 0.25;
	float burn = flame(at - vec2(0.1, 0.62));
	if (hidden) burn = 0.;
	if (dark > 0.5) {
		float glow = 0.15 * exp(-length((at - vec2(0.25, 1.6)) * vec2(1., 0.85)) * 1.25);
		tone = (hidden ? min(tone, 0.55 + 0.4 * tone) : max(tone, 0.)) + max(0., glow - 0.022) * (sky_ ? 1. : floor_ ? mix(1., 0.35, smoothstep(-6., -1., p.z)) : 0.3) + smoothstep(0.03, 1.0, burn) * 1.6;
	} else {
		// By day it's seen by its edges: dark where it's thin, clear where it's hottest.
		float edge = smoothstep(0.0, 0.12, burn) * (1. - smoothstep(0.1, 0.92, burn));
		tone = mix(tone, 1.0, smoothstep(0.1, 0.8, burn)) * (1. - 0.9 * edge);
	}
	color = vec4(vec3(clamp(tone, 0., 4.)), 1);
}`;

const show = `#version 300 es
precision highp float;
uniform sampler2D sum;
uniform float count, dark;
out vec4 color;
void main() {
	float tone = texelFetch(sum, ivec2(gl_FragCoord.xy), 0).r / count;
	tone = dark > 0.5 ? 1. - exp(-tone * 1.5) : tone;
	color = vec4(vec3(pow(clamp(tone, 0., 1.), 1. / 1.35)), 1);
}`;

function scars(seed) {
	const random = seeded(seed);
	const list = [];
	for (let index = 0; index < 18; index += 1) {
		const around = (index / 18) * 6.283 + random() * 0.5;
		const up = -0.35 + 1.25 * ((index * 0.618) % 1);
		const flat = Math.sqrt(Math.max(0.05, 1 - up * up));
		const direction = [Math.cos(around) * flat, up, Math.sin(around) * flat];
		const reach = 1 / Math.hypot(direction[0] / 2.15, direction[1], direction[2] / 1.25);
		const radius = 0.85 + random() * 0.9;
		const depth = 0.16 + random() * 0.16;
		list.push(...direction.map((part) => part * (reach + radius - depth)), radius);
	}
	return new Float32Array(list);
}

export async function still({ height = 1000, mode = "light", passes = 160, width = 2000, seed = 7 }) {
	const canvas = new OffscreenCanvas(width, height);
	const gl = makeContext(canvas);
	gl.getExtension("EXT_color_buffer_float");
	gl.getExtension("EXT_float_blend");
	const program = makeProgram(gl, shader);
	program.check();
	const last = makeProgram(gl, show);
	const sum = makeTarget(gl, width, height, { filter: gl.NEAREST, format: gl.RGBA32F });
	gl.viewport(0, 0, width, height);
	const dark = mode === "dark" ? 1 : 0;
	for (let pass = 0; pass < passes; pass += 1) {
		gl.bindFramebuffer(gl.FRAMEBUFFER, sum.buffer);
		gl[pass ? "enable" : "disable"](gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		program.use({ dark, jitter: [((pass * 0.7549) % 1) - 0.5, ((pass * 0.5698) % 1) - 0.5], pass, scoops: scars(seed), size: [width, height] });
		// In strips, or the first frame takes so long that the browser gives up on it.
		gl.enable(gl.SCISSOR_TEST);
		for (let strip = 0; strip < 10; strip += 1) {
			gl.scissor(0, strip * Math.ceil(height / 10), width, Math.ceil(height / 10));
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.finish();
		}
		gl.disable(gl.SCISSOR_TEST);
		if (pass % 10 === 9) {
			await new Promise((done) => setTimeout(done, 5));
		}
	}
	gl.disable(gl.BLEND);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.bindTexture(gl.TEXTURE_2D, sum.texture);
	last.use({ count: passes, dark, sum: { unit: 0 } });
	gl.drawArrays(gl.TRIANGLES, 0, 3);
	const copy = new OffscreenCanvas(width, height);
	copy.getContext("2d").drawImage(canvas, 0, 0);
	return copy;
}

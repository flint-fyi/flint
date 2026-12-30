// Matte solids on a table that is the page itself, lit by one big soft light. It's a small path tracer:
// each frame adds one more sample to the last, so a solid that turns slowly stays smooth and one at rest stays still.
import { free, makeContext, makeProgram, makeTarget } from "../../kits/render/gl.js";

// Every solid stands on y = 0 and fits in a ball around (0, 0.5, 0). Each sets the distance and what it's made of.
export const kinds = {
	stone: `d = -9.; { const vec3 N[13] = vec3[13](vec3(0.92,0.3,0.25),vec3(-0.85,0.42,0.32),vec3(0.2,0.55,0.81),vec3(-0.35,0.12,0.93),vec3(0.62,-0.2,0.76),vec3(0.1,0.98,-0.12),vec3(-0.5,0.8,-0.34),vec3(0.55,0.75,-0.36),vec3(0.3,0.1,-0.95),vec3(-0.7,0.1,-0.7),vec3(-0.93,-0.22,0.29),vec3(0.9,-0.32,-0.3),vec3(0.42,0.72,0.55));
		const float D[13] = float[13](0.4,0.42,0.42,0.4,0.42,0.5,0.47,0.48,0.38,0.42,0.42,0.42,0.46); vec3 q = p - vec3(0,0.46,0);
		for (int i = 0; i < 13; i++) d = smax(d, dot(q, normalize(N[i])) - D[i], 0.018); d = smax(d, -p.y, 0.02); } color = vec3(0.13,0.25,0.47);`,
	coil: `{ vec3 q = p; float a = atan(q.z, q.x) / TAU; float r = length(q.xz) - 0.31; float pitch = 0.185; float turns = clamp(floor(q.y / pitch - a - 0.36 + 0.5), 0., 4.); 
		float y = q.y - 0.066 - pitch * clamp(turns + a, 0., 4.); d = (length(vec2(r, y)) - 0.066) * 0.86; } color = vec3(0.78,0.1,0.055);`,
	stack: `{ d = 9.; for (int i = 0; i < 5; i++) { float f = float(i); vec3 q = p - vec3(0.035 * sin(f * 2.3), 0.082 + f * 0.166, 0.03 * cos(f * 1.7)); q.xz = spin(q.xz, 0.24 * sin(f * 1.9 + 0.4)); float e = box(q, vec3(0.37 - 0.012 * f, 0.08, 0.3), 0.03); if (e < d) { d = e; color = i == 0 ? vec3(0.055,0.3,0.22) : i == 1 ? vec3(0.86,0.42,0.5) : i == 2 ? vec3(0.9,0.52,0.05) : i == 3 ? vec3(0.09,0.24,0.66) : vec3(0.82,0.8,0.74); } } }`,
	hinge: `{ vec3 q = p - vec3(0, 0.0, 0.1); float open = 0.95; color = vec3(0.86,0.5,0.03); d = 9.;
		for (int side = -1; side <= 1; side += 2) { float s = float(side); vec3 r = q; r.xz = spin(r.xz, s * open * 0.5 ); vec3 plate = r - vec3(s * 0.27, 0.42, 0.); float e = box(plate, vec3(0.25, 0.42, 0.032), 0.025);
			for (int k = -1; k <= 1; k += 2) e = max(e, 0.062 - length(plate.xy - vec2(s * 0.09, float(k) * 0.24))); d = min(d, e); }
		float knuckle = max(length(q.xz) - 0.085, abs(q.y - 0.42) - 0.42); knuckle = max(knuckle, 0.007 - abs(abs(abs(q.y - 0.42) - 0.168) - 0.0)); d = min(d, knuckle - 0.004);
		float pin = max(length(q.xz) - 0.05, abs(q.y - 0.45) - 0.47) - 0.01; if (pin < d) { d = pin; color = vec3(0.12,0.12,0.14); } }`,
	lens: `{ vec3 q = p - vec3(0, 0.47, 0); float R = 0.86, off = 0.76; float glassy = max(length(q - vec3(0,0,off)) - R, length(q + vec3(0,0,off)) - R); 
		vec2 ring = vec2(length(q.xy) - 0.41, q.z); float hoop = length(max(abs(ring) - vec2(0.03, 0.075), 0.)) - 0.015; float foot = box(p - vec3(0,0.03,0), vec3(0.2,0.03,0.15), 0.02); hoop = min(hoop, foot);
		if (hoop < glassy) { d = hoop; color = vec3(0.03,0.3,0.3); } else { d = glassy; color = vec3(0.6,0.9,0.86); glass = 1.; } }`,
	flame: `{ float t = clamp(p.y / 1.12, 0., 1.); vec3 q = p; q.x -= 0.2 * sin(t * 3.6) * t - 0.05; q.z -= 0.05 * sin(t * 5.); float a = atan(q.z, q.x); float w = 0.36 * pow(max(0., sin(PI * pow(t * 0.93 + 0.07, 0.62))), 0.85) * (1. + 0.17 * cos(3. * a + t * 5.5)) ; w = max(w, 0.0);
		d = (length(q.xz) - w) * 0.55; d = smax(d, p.y - 1.1, 0.02); d = smax(d, -p.y, 0.03); color = mix(vec3(0.95,0.5,0.06), vec3(0.88,0.17,0.02), smoothstep(0.05, 0.75, t)); }`,
	blocks: `{ vec3 q = p - vec3(0, 0.4, 0); float notch = box(q - vec3(0.24, 0.2, 0.2), vec3(0.24), 0.0); d = smax(box(q, vec3(0.4), 0.03), -notch, 0.02); color = vec3(0.07,0.2,0.62); float key = box(q - vec3(0.27, 0.23, 0.23), vec3(0.2), 0.03); if (key < d) { d = key; color = vec3(0.9,0.55,0.06); } }`,
	brackets: `{ color = vec3(0.86,0.5,0.03); d = 9.; for (int s = -1; s <= 1; s += 2) { float k = float(s); vec3 q = p - vec3(k * 0.16, 0.45, 0); float ring = length(vec2(length(q.xy) - 0.36, q.z)) - 0.075; ring = smax(ring, 0.06 - q.x * k, 0.02); d = min(d, ring); } float ball = length(p - vec3(0,0.45,0)) - 0.14; ball = min(ball, max(length(p.xz) - 0.03, abs(p.y - 0.2) - 0.2)); if (ball < d) { d = ball; color = vec3(0.13,0.13,0.15); } }`,
	hash: `{ vec3 q = p - vec3(0, 0.44, 0); q.xy = spin(q.xy, 0.0); d = 9.; for (int s = -1; s <= 1; s += 2) { float k = float(s); vec3 u = q; u.x -= u.y * 0.18; d = min(d, box(u - vec3(k * 0.15, 0, 0), vec3(0.055, 0.43, 0.075), 0.02)); d = min(d, box(q - vec3(0, k * 0.15, 0), vec3(0.42, 0.055, 0.075), 0.02)); } d *= 0.95; color = vec3(0.1,0.1,0.12); }`,
	crate: `{ vec3 q = p - vec3(0, 0.37, 0); d = box(q, vec3(0.42, 0.37, 0.34), 0.03); color = vec3(0.62,0.33,0.14); float strap = box(q, vec3(0.09, 0.378, 0.348), 0.01); if (strap < d) { d = strap; color = vec3(0.85,0.12,0.07); } d = max(d, 0.004 - abs(q.y - 0.18)); }`,
	steps: `{ d = 9.; for (int i = 0; i < 4; i++) { float f = float(i); float e = box(p - vec3(-0.12 + f * 0.09, 0.1 + f * 0.2, 0), vec3(0.34 - f * 0.05, 0.085, 0.2), 0.03); if (e < d) { d = e; color = i % 2 == 0 ? vec3(0.8,0.1,0.06) : vec3(0.84,0.8,0.72); } } }`,
	globe: `{ vec3 q = p - vec3(0, 0.47, 0); d = length(q) - 0.33; color = vec3(0.06,0.28,0.62); vec3 r = q; r.xy = spin(r.xy, 0.42); float ring = length(max(abs(vec2(length(r.xz) - 0.49, r.y)) - vec2(0.05, 0.012), 0.)) - 0.01; if (ring < d) { d = ring; color = vec3(0.88,0.52,0.05); } float foot = max(length(p.xz) - 0.1, abs(p.y - 0.07) - 0.07) - 0.01; if (foot < d) { d = foot; color = vec3(0.12); } }`,
	wedges: `{ d = 9.; for (int s = -1; s <= 1; s += 2) { float k = float(s); vec3 q = p - vec3(k * 0.23, 0.44, 0); q.x *= k; float c = max(abs(q.y) * 0.72 + q.x * 0.72 - 0.24, -(abs(q.y) * 0.72 + q.x * 0.72 - 0.09)); c = max(c, max(abs(q.z) - 0.14, abs(q.y) - 0.44)); c -= 0.015; if (c < d) { d = c; color = s < 0 ? vec3(0.03,0.36,0.36) : vec3(0.9,0.42,0.3); } } }`,
	hexagon: `{ vec3 q = p - vec3(0, 0.44, 0); vec2 h = abs(q.xy); float e = max(dot(h, vec2(0.866, 0.5)), h.y) - 0.41; d = smax(e, abs(q.z) - 0.17, 0.04); d = smax(d, 0.17 - length(q.xy), 0.03); color = vec3(0.12,0.4,0.16); }`,
	pencil: `{ vec3 q = p.yxz - vec3(0.5, 0, 0); q.xy = spin(q.xy, 0.1); vec2 h = abs(q.zy); float e = max(dot(h, vec2(0.866, 0.5)), h.y) - 0.15; float tip = (length(q.zy) - (0.52 - q.x) * 0.5) * 0.89; d = smax(smax(e, tip, 0.01), -q.x - 0.48, 0.02) * 0.95; color = q.x > 0.4 ? vec3(0.1,0.1,0.12) : tip > e ? vec3(0.8,0.55,0.3) : q.x < -0.34 ? vec3(0.86,0.42,0.5) : vec3(0.9,0.55,0.05); }`,
	perch: `{ float a = clamp(p.y / 0.55, 0., 1.); d = (length(p.xz) - mix(0.34, 0.05, a)) * 0.85; d = smax(smax(d, p.y - 0.5, 0.02), -p.y, 0.02); color = vec3(0.84,0.8,0.72); float ball = length(p - vec3(0, 0.68, 0)) - 0.21; if (ball < d) { d = ball; color = vec3(0.88,0.3,0.05); } }`,
	coins: `{ d = 9.; for (int i = 0; i < 3; i++) { float f = float(i); vec3 q = p - vec3(-0.21 + f * 0.21, 0.4, 0.14 - f * 0.14); float e = smax(length(q.xy) - 0.39, abs(q.z) - 0.045, 0.03); if (e < d) { d = e; color = i == 0 ? vec3(0.88,0.52,0.05) : i == 1 ? vec3(0.78,0.12,0.07) : vec3(0.07,0.22,0.6); } } }`,
	arch: `{ vec3 q = p - vec3(0, 0.36, 0); d = smax(box(q, vec3(0.44, 0.36, 0.2), 0.02), 0.23 - length(p.xy - vec2(0, 0.16)), 0.02); d = smax(d, -box(p - vec3(0,0.05,0), vec3(0.23, 0.12, 0.4), 0.), 0.02); color = vec3(0.82,0.38,0.48); float cap = box(p - vec3(0, 0.8, 0), vec3(0.3, 0.07, 0.17), 0.03); if (cap < d) { d = cap; color = vec3(0.05,0.32,0.3); } }`,
	ramp: `{ vec3 q = p - vec3(0, 0.0, 0); d = max(dot(q - vec3(0.1, 0.42, 0), normalize(vec3(-0.75, 0.85, 0))), box(q - vec3(0,0.42,0), vec3(0.46, 0.42, 0.24), 0.)); d = d - 0.015; color = vec3(0.11,0.11,0.13); }`,
	pyramid: `{ d = 9.; for (int i = 0; i < 2; i++) { vec3 q = p - (i == 0 ? vec3(-0.1, 0, 0) : vec3(0.27, 0, 0.22)); float tall = i == 0 ? 0.88 : 0.5; vec2 h = abs(q.xz); float e = (max(h.x, h.y) - (tall - q.y) * 0.5) * 0.85; e = smax(e, -q.y, 0.02); if (e < d) { d = e; color = i == 0 ? vec3(0.05,0.42,0.26) : vec3(0.78,0.78,0.7); } } }`,
	torus: `{ vec3 q = p - vec3(0, 0.45, 0); d = length(vec2(length(q.xy) - 0.29, q.z)) - 0.15; color = vec3(0.05,0.44,0.62); }`,
	ball: `{ d = length(p - vec3(0, 0.42, 0)) - 0.42; color = vec3(0.12,0.27,0.55); }`,
	bend: `{ vec3 q = p - vec3(0, 0.46, 0); vec3 a = q - vec3(0, 0.185, 0), b = q + vec3(0, 0.185, 0); float up = length(vec2(length(a.xy) - 0.185, a.z)); if (a.x > 0. && a.y < 0.) up = 9.; float down = length(vec2(length(b.xy) - 0.185, b.z)); if (b.x < 0. && b.y > 0.) down = 9.; up = min(up, length(a - vec3(0.185, 0, 0))); down = min(down, length(b + vec3(0.185, 0, 0))); d = min(up, down) - 0.088; color = vec3(0.86,0.16,0.04); }`,
	jack: `{ vec3 q = p - vec3(0, 0.33, 0); q.xy = spin(q.xy, 0.78); q.yz = spin(q.yz, 0.62); vec3 h = abs(q); d = min(min(length(h - vec3(clamp(h.x, 0., 0.34), 0, 0)), length(h - vec3(0, clamp(h.y, 0., 0.34), 0))), length(h - vec3(0, 0, clamp(h.z, 0., 0.34)))) - 0.1; color = vec3(0.3,0.5,0.06); }`,
	bowls: `{ d = 9.; for (int i = 0; i < 3; i++) { float f = float(i); vec3 q = p - vec3(0, 0.46, 0); float r = 0.45 - f * 0.13; float e = smax(abs(length(q) - r) - 0.028, q.y - 0.0, 0.02); if (e < d) { d = e; color = i == 0 ? vec3(0.05,0.4,0.24) : i == 1 ? vec3(0.1,0.17,0.3) : vec3(0.86,0.6,0.1); } } }`,
};

const fragment = (list) => `#version 300 es
precision highp float;
const float PI = 3.14159265, TAU = 6.2831853;
#define COUNT ${list.length}
uniform vec4 places[COUNT < 2 ? 2 : COUNT]; // x, z, turned, size
uniform vec2 size;
uniform vec4 view; // looks at x, y; units across; how far down it looks
uniform float dark, pass, mixing, first;
uniform vec3 page;
uniform sampler2D before;
out vec4 result;

uint seed;
float random() { seed = seed * 747796405u + 2891336453u; uint word = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; word = (word >> 22u) ^ word; return float(word) / 4294967296.; }
float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * 0.25; }
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }

${list.map((kind, index) => `float solid${index}(vec3 p, inout vec3 color, inout float glass) { float d; ${kinds[kind]} return d; }`).join("\n")}

float scene(vec3 p, out vec3 color, out float glass, out int which) {
	float d = p.y; color = vec3(-1); glass = 0.; which = -1;
	${list
		.map(
			(_, index) => `{ vec4 at = places[${index}]; vec3 q = (p - vec3(at.x, 0, at.y)) / at.w; float ball = length(q - vec3(0, 0.52, 0)) - 0.72;
		if (ball > 0.12) d = min(d, ball * at.w); else { q.xz = spin(q.xz, at.z); vec3 c; float g = 0.; float e = solid${index}(q, c, g) * at.w; if (e < d) { d = e; color = c; glass = g; which = ${index}; } } }`,
		)
		.join("\n\t")}
	return d;
}
float scene(vec3 p) { vec3 c; float g; int w; return scene(p, c, g, w); }
vec3 slope(vec3 p) { vec2 e = vec2(0.0008, -0.0008); return normalize(e.xyy * scene(p + e.xyy) + e.yyx * scene(p + e.yyx) + e.yxy * scene(p + e.yxy) + e.xxx * scene(p + e.xxx)); }
float march(vec3 o, vec3 d, float far) {
	float t = 0.;
	for (int i = 0; i < 110; i++) {
		vec3 p = o + d * t;
		if (p.y > 1.5 && d.y > 0.) return -1.;
		float s = scene(p);
		if (s < 0.0006) return t;
		t += s;
		if (t > far) return -1.;
	}
	return t;
}
vec3 around(vec3 n) { float a = random() * TAU, z = random() * 2. - 1.; return normalize(n + vec3(sqrt(1. - z * z) * vec2(cos(a), sin(a)), z) * 0.999); }

const vec3 KEY = normalize(vec3(-0.62, 0.72, 0.5));
vec3 keyColor() { return dark > 0.5 ? vec3(0.62, 0.72, 0.9) * 1.25 : vec3(1.0, 0.965, 0.9) * 2.2; }
vec3 sky(vec3 d) { return dark > 0.5 ? vec3(0.2, 0.22, 0.27) * (0.45 + 0.8 * max(0., d.y)) : vec3(0.86, 0.93, 1.02) * (0.6 + 0.5 * max(0., d.y)); }
// What a bare spot on the table gets, so that the table comes out as exactly the page's color.
vec3 bare() { return keyColor() * KEY.y + (dark > 0.5 ? vec3(0.2, 0.22, 0.27) * (0.45 + 0.8 * 0.6667) : vec3(0.86, 0.93, 1.02) * (0.6 + 0.5 * 0.6667)); }
vec3 key(vec3 p, vec3 n) {
	float a = random() * TAU, r = sqrt(random()) * 0.24;
	vec3 u = normalize(cross(KEY, vec3(0, 1, 0))), v = cross(u, KEY);
	vec3 l = normalize(KEY + (u * cos(a) + v * sin(a)) * r);
	float facing = dot(n, l);
	if (facing <= 0.) return vec3(0);
	return march(p + n * 0.003, l, 5.) < 0. ? keyColor() * facing : vec3(0);
}

vec3 trace(vec3 o, vec3 d) {
	vec3 light = vec3(0), left = vec3(1);
	bool table = false; float shown = 1.;
	for (int bounce = 0; bounce < 5; bounce++) {
		float t = march(o, d, 14.);
		if (t < 0.) { if (bounce == 0) return page; light += left * sky(d); break; }
		vec3 p = o + d * t, color; float glass; int which;
		scene(p, color, glass, which);
		if (color.x < 0. || p.y < 0.0012) {
			if (bounce == 0) {
				table = true; color = vec3(1);
				// Away from the solids the table fades into the page.
				float near = 9.; for (int i = 0; i < COUNT; i++) near = min(near, length(p.xz - places[i].xy) / places[i].w);
				shown = 1. - smoothstep(0.75, 1.6, near);
			}
			else color = page;
			vec3 n = vec3(0, 1, 0);
			left *= color;
			light += left * key(p, n);
			o = p + n * 0.003; d = around(n);
			continue;
		}
		vec3 n = slope(p);
		if (glass > 0.5) {
			// A thin tinted lens: in one side, out of the other.
			float shine = 0.04 + 0.96 * pow(1. - abs(dot(n, d)), 5.);
			if (random() < shine) { d = reflect(d, n); o = p + n * 0.004; light += left * smoothstep(0.93, 0.98, dot(d, KEY)) * keyColor() * 1.5; continue; }
			vec3 in_ = refract(d, n, 1. / 1.5);
			vec3 q = p - n * 0.006; float inside = 0.;
			for (int i = 0; i < 24; i++) { float s = -scene(q + in_ * inside); if (s < 0.0008) break; inside += s; }
			q += in_ * inside; n = slope(q);
			vec3 out_ = refract(in_, -n, 1.5);
			left *= exp(-inside * vec3(3.4, 0.75, 1.0));
			d = dot(out_, out_) > 0. ? out_ : reflect(in_, -n); o = q + d * 0.02;
			continue;
		}
		${list.includes("flame") ? `if (which == ${list.indexOf("flame")} && dark > 0.5) light += left * mix(vec3(2.9, 1.25, 0.24), vec3(1.5, 0.22, 0.03), smoothstep(0.02, 0.85, p.y)) * (bounce == 0 ? 0.42 : 1.7);` : ""}
		// Matte, with the faintest sheen at a glancing angle.
		float sheen = 0.03 + 0.4 * pow(1. - max(0., -dot(n, d)), 5.);
		if (random() < sheen) { d = normalize(reflect(d, n) + 0.35 * (vec3(random(), random(), random()) - 0.5)); o = p + n * 0.004; continue; }
		left *= color;
		light += left * key(p, n);
		o = p + n * 0.003; d = around(n);
	}
	return table ? page * mix(vec3(1), light / bare(), shown) : light * (dark > 0.5 ? 0.95 : 0.5);
}

void main() {
	seed = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(pass) * 26699u + 7u; random(); random();
	vec2 at = (gl_FragCoord.xy + vec2(random(), random()) - 0.5 - size * 0.5) / size.x * view.z;
	vec3 look = normalize(vec3(0, -view.w, -1.)), up = normalize(vec3(0, 1., -view.w)), side = vec3(1, 0, 0);
	const float FAR = 11.;
	vec3 eye = vec3(view.x, view.y, 0) - look * FAR;
	vec3 d = normalize(look * FAR + side * at.x + up * at.y);
	vec3 color = min(trace(eye, d), vec3(4));
	vec2 edge = min(gl_FragCoord.xy, size - gl_FragCoord.xy) / size.y;
	color = mix(page, color, smoothstep(0., 0.09, edge.y) * (COUNT > 1 ? 1. : smoothstep(0., 0.09, edge.x)));
	vec3 old = texelFetch(before, ivec2(gl_FragCoord.xy), 0).rgb;
	result = vec4(first > 0.5 ? color : mix(old, color, mixing), 1);
}`;

const show = `#version 300 es
precision highp float;
uniform sampler2D sum;
uniform vec3 page;
out vec4 color;
void main() {
	vec3 c = texelFetch(sum, ivec2(gl_FragCoord.xy), 0).rgb;
	c = c / (1. + max(vec3(0), c - 0.8) * 0.8);
	c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - 0.055, step(0.0031308, c));
	color = vec4(c, 1);
}`;
// The opposite of the above, to start from the still picture.
const load = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec2 size;
out vec4 color;
void main() {
	vec2 at = gl_FragCoord.xy / size;
	vec3 c = texture(picture, vec2(at.x, 1. - at.y)).rgb;
	c = mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
	c = mix(c, 0.36 * c / (1. - 0.8 * c), step(0.8, c));
	color = vec4(c, 1);
}`;

export const linear = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
export const pages = { dark: "#242426", light: "#e7e5e0" };
export const row = ["stone", "coil", "stack", "hinge", "lens", "flame"];
// Where each stands: across, toward us, how it's turned, how big.
export const spots = [
	[-2.33, 0.2, 0.35, 1.12],
	[-1.41, -0.42, 0, 1.1],
	[-0.45, 0.22, 0.3, 1.06],
	[0.5, -0.38, 0.22, 1.12],
	[1.43, 0.22, -0.38, 1.08],
	[2.38, -0.1, 0, 1.12],
];
export const rowView = [0, 0.5, 5.88, 0.3];

export class Solids {
	constructor(canvas, { list = row, mode, places = spots, view = rowView }) {
		this.gl = makeContext(canvas, { alpha: false });
		const { gl } = this;
		if (!gl?.getExtension("EXT_color_buffer_float")) {
			throw new Error("No WebGL");
		}
		Object.assign(this, { canvas, mode, pass: 0, places, view });
		this.page = linear(pages[mode]);
		this.tracer = makeProgram(gl, fragment(list));
		this.show = makeProgram(gl, show);
		this.load = makeProgram(gl, load);
		gl.bindVertexArray(gl.createVertexArray());
	}

	check() {
		this.tracer.check();
		this.show.check();
		this.load.check();
	}

	resize(width, height, picture) {
		const { gl } = this;
		this.canvas.width = width;
		this.canvas.height = height;
		for (const target of this.targets ?? []) {
			gl.deleteTexture(target.texture);
			gl.deleteFramebuffer(target.buffer);
		}
		this.targets = [0, 1].map(() => makeTarget(gl, width, height, { filter: gl.NEAREST, format: gl.RGBA32F }));
		gl.viewport(0, 0, width, height);
		if (picture) {
			const texture = gl.createTexture();
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			for (const target of this.targets) {
				gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
				this.load.use({ picture: { unit: 0 }, size: [width, height] });
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			}
			gl.deleteTexture(texture);
			this.present();
		}
	}

	present() {
		const { gl } = this;
		gl.disable(gl.SCISSOR_TEST);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.bindTexture(gl.TEXTURE_2D, this.targets[0].texture);
		this.show.use({ sum: { unit: 0 } });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	}

	// Adds one sample, only between two columns of pixels if that's all that changes.
	draw({ first = false, from = 0, mixing, to = this.canvas.width, turns = [] }) {
		const { canvas, gl, targets } = this;
		this.pass += 1;
		gl.bindFramebuffer(gl.FRAMEBUFFER, targets[1].buffer);
		gl.bindTexture(gl.TEXTURE_2D, targets[0].texture);
		gl.enable(gl.SCISSOR_TEST);
		gl.scissor(from, 0, to - from, canvas.height);
		const places = this.places.flatMap(([x, z, turned, scale], index) => [x, z, turned + (turns[index] ?? 0), scale]);
		if (places.length < 8) {
			places.push(0, 0, 0, 1);
		}
		this.tracer.use({ before: { unit: 0 }, dark: this.mode === "dark" ? 1 : 0, first: first ? 1 : 0, mixing, page: this.page, pass: this.pass % 60000, places, size: [canvas.width, canvas.height], view: this.view });
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		// The rest of the picture has to be in both, or it would flicker.
		gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets[1].buffer);
		gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets[0].buffer);
		gl.blitFramebuffer(from, 0, to, canvas.height, from, 0, to, canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
	}

	free() {
		free(this.gl);
	}
}

export async function still({ height = 720, kind, mode = "light", passes = 200, width = 2160 }) {
	const canvas = new OffscreenCanvas(width, height);
	const options = kind ? { list: [kind], places: [[0, 0, 0.45, 1]], view: [0, 0.42, 1.75, 0.34] } : {};
	const solids = new Solids(canvas, { mode, ...options });
	solids.check();
	solids.resize(width, height);
	for (let pass = 0; pass < passes; pass += 1) {
		const strips = Math.ceil(width / 240);
		for (let strip = 0; strip < strips; strip += 1) {
			solids.draw({ first: pass === 0, from: strip * 240, mixing: 1 / (pass + 1), to: Math.min(width, strip * 240 + 240) });
			solids.gl.finish();
		}
		if (pass % 8 === 7) {
			await new Promise((done) => setTimeout(done, 2));
		}
	}
	solids.present();
	const copy = new OffscreenCanvas(width, height);
	copy.getContext("2d").drawImage(canvas, 0, 0);
	solids.free();
	return copy;
}

export async function sheet({ mode, passes = 60, size = 300 }) {
	const names = Object.keys(kinds);
	const canvas = new OffscreenCanvas(size * 7, size * Math.ceil(names.length / 7));
	const pen = canvas.getContext("2d");
	for (const [index, kind] of names.entries()) {
		pen.drawImage(await still({ height: size, kind, mode, passes, width: size }), (index % 7) * size, Math.floor(index / 7) * size);
	}
	return canvas;
}

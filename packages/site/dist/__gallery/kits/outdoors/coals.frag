#version 300 es
precision highp float;
precision highp int;
out vec4 color;
uniform vec2 size;      // whole picture, in pixels
uniform vec2 offset;    // where this strip starts
uniform float scale;    // pixels per unit
uniform int stage;      // 0 cool, 1 warm, 2 hot
uniform int day;
uniform ivec2 asking;   // a pixel whose lump to report, or -1
uniform vec3 only;     // a lump to draw alone, or -1
const float COLUMNS = 24.0;

uvec3 pcg(uvec3 v) {
	v = v * 1664525u + 1013904223u;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	v ^= v >> 16u;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	return v;
}
vec3 hash(vec3 p) { return vec3(pcg(uvec3(ivec3(floor(p)) + 4096)) >> 8u) / 16777216.0; }
float wrap(float x) { return mod(x, COLUMNS); }

float noise(vec3 p) {
	vec3 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float n = 0.0;
	for (int k = 0; k < 8; k++) {
		vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1);
		vec3 w = mix(1.0 - f, f, o);
		n += w.x * w.y * w.z * hash(i + o).x;
	}
	return n;
}
float fbm(vec3 p) {
	float sum = 0.0, amplitude = 0.5;
	for (int k = 0; k < 5; k++) { sum += amplitude * noise(p); p = p * 2.03 + 7.1; amplitude *= 0.5; }
	return sum;
}
// Distance to the nearest edge between cells: the crackle in burnt wood.
vec2 crackle(vec3 p) {
	vec3 i = floor(p), f = fract(p);
	float first = 9.0, second = 9.0, tone = 0.0;
	for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
		vec3 o = vec3(x, y, z);
		vec3 h = hash(i + o + 31.0);
		float d = length(o + 0.15 + 0.7 * h - f);
		if (d < first) { second = first; first = d; tone = h.z; } else if (d < second) { second = d; }
	}
	return vec2(second - first, tone);
}
// Thin, wandering, and only in patches.
float cracked(vec3 l) {
	vec3 q = l + 0.35 * (vec3(noise(l * 2.7), noise(l * 2.7 + 9.0), noise(l * 2.7 + 19.0)) - 0.5);
	float long_ = 1.0 - smoothstep(0.0, 0.07, crackle(q * vec3(1.3, 4.4, 4.4)).x);
	float small = 1.0 - smoothstep(0.0, 0.09, crackle(q * vec3(4.6, 6.6, 6.6) + 5.0).x);
	float patches = smoothstep(0.42, 0.6, noise(l * 1.9 + 3.0));
	return max(long_ * 0.85, small * patches * 0.7);
}
mat3 turn(vec3 r) {
	vec3 c = cos(r), s = sin(r);
	return mat3(c.y, 0, -s.y, 0, 1, 0, s.y, 0, c.y) * mat3(1, 0, 0, 0, c.x, s.x, 0, -s.x, c.x) * mat3(c.z, s.z, 0, -s.z, c.z, 0, 0, 0, 1);
}
float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }

float mound(float x) {
	float a = x / COLUMNS * 6.2831853;
	return 0.16 * sin(a * 2.0 + 0.7) + 0.13 * sin(a * 3.0 + 2.1) + 0.07 * sin(a * 7.0);
}

// One lump: a rough block with its corners knocked off. local comes back for texturing.
float lump(vec3 p, vec3 id, out vec3 local) {
	vec3 h = hash(vec3(wrap(id.x), id.yz));
	vec3 g = hash(vec3(wrap(id.x), id.yz) + 57.0);
	vec3 c = vec3(id.x + 0.5, 0.0, id.z * 0.8);
	c.x += (h.x - 0.5) * 0.55 + (mod(id.y + id.z, 2.0) - 0.5) * 0.5;
	c.z += (h.z - 0.5) * 0.4;
	c.y = -0.1 + id.y * 0.52 + (h.y - 0.5) * 0.26 + mound(c.x) * id.y + (id.z < 0.5 ? -0.12 : 0.0) + (id.z > 1.5 ? 0.18 : 0.0);
	vec3 q = turn(vec3((g.x - 0.5) * 1.3, g.y * 3.14, (g.z - 0.5) * 1.1)) * (p - c);
	local = q + g * 40.0;
	vec3 b = vec3(0.62, 0.36, 0.42) * (0.72 + 0.5 * vec3(h.y, h.z, h.x));
	if (id.y > 1.5) b *= 0.78;
	vec3 d = abs(q) - b;
	float block = smax(smax(d.x, d.y, 0.14), d.z, 0.14);
	for (int k = 0; k < 5; k++) {
		vec3 n = normalize(hash(vec3(wrap(id.x), id.yz) + 91.0 + float(k) * 13.0) - 0.5);
		block = smax(block, dot(q, n) - dot(b, abs(n)) * 0.72, 0.09);
	}
	return block;
}
// One lump that happens to be a heart. The outline is Inigo Quilez's sdHeart.
const vec3 HEART = vec3(15.45, 0.9, 0.52);
float square(vec2 v) { return dot(v, v); }
float heart(vec3 p, out vec3 local) {
	vec3 q = p - HEART;
	q = turn(vec3(-0.52, 0.16, -0.2)) * q;
	local = q + 17.0;
	vec2 h = vec2(abs(q.x), q.y + 0.52);
	float d = h.x + h.y > 1.0
		? sqrt(square(h - vec2(0.25, 0.75))) - 0.35355
		: sqrt(min(square(h - vec2(0.0, 1.0)), square(h - 0.5 * max(h.x + h.y, 0.0)))) * sign(h.x - h.y);
	return smax(d + 0.05, abs(q.z) - 0.17 + 0.16 * square(q.xy), 0.2) - 0.03;
}
float map(vec3 p, out vec3 local, out vec3 which) {
	float best = p.y + 0.45 + max(p.z - 1.7, 0.0) * 0.9;
	local = p; which = vec3(-1.0);
	float column = floor(p.x);
	for (int x = -2; x <= 2; x++) for (int y = 0; y < 3; y++) for (int z = 0; z < 4; z++) {
		vec3 id = vec3(column + float(x), y, z);
		if (y == 2 && (hash(vec3(wrap(id.x), 7.0, z)).x > 0.42 || z == 0)) continue;
		if ((y > 0 && z < 3 && abs(id.x + 0.5 - HEART.x) < 1.05)) continue;
		if (y == 1 && z == 0 && hash(vec3(wrap(id.x), 9.0, z)).x > 0.35) continue;
		vec3 l;
		float d = lump(p, id, l);
		if (d < best) { best = d; local = l; which = vec3(wrap(id.x), y, z); }
	}
	vec3 l;
	float d = heart(p, l);
	if (d < best) { best = d; local = l; which = vec3(40.0, 0.0, 0.0); }
	return best;
}
float detail(vec3 p) {
	vec3 l, w;
	float d = map(p, l, w);
	if (w.x < 0.0) return d - 0.05 * fbm(p * 6.0);
	float crack = cracked(l);
	return (d + 0.03 * crack - 0.11 * (fbm(l * 3.4) - 0.5) - 0.03 * (fbm(l * 15.0) - 0.5)) * 0.62;
}
vec3 normalAt(vec3 p) {
	vec2 e = vec2(0.004, 0.0);
	return normalize(vec3(detail(p + e.xyy) - detail(p - e.xyy), detail(p + e.yxy) - detail(p - e.yxy), detail(p + e.yyx) - detail(p - e.yyx)));
}
float open(vec3 p, vec3 n, float reach) {
	float o = 0.0, w = 1.0, total = 0.0;
	for (int k = 1; k <= 6; k++) {
		float s = reach * float(k) / 6.0;
		vec3 l, i;
		o += w * clamp(map(p + n * s, l, i) / s, 0.0, 1.0); total += w; w *= 0.8;
	}
	return o / total;
}
vec3 blackbody(float t) {
	t = clamp(t, 0.0, 1.0);
	vec3 c = mix(vec3(0.0), vec3(0.16, 0.012, 0.002), smoothstep(0.0, 0.25, t));
	c = mix(c, vec3(0.62, 0.075, 0.008), smoothstep(0.2, 0.5, t));
	c = mix(c, vec3(1.0, 0.25, 0.03), smoothstep(0.45, 0.75, t));
	return mix(c, vec3(1.0, 0.58, 0.2), smoothstep(0.75, 1.0, t));
}
void main() {
	vec3 total = vec3(0.0);
	float cover = 0.0;
	float tilt = 0.44;
	vec3 forward = vec3(0.0, -sin(tilt), cos(tilt)), up = vec3(0.0, cos(tilt), sin(tilt));
	for (int sampleIndex = 0; sampleIndex < 4; sampleIndex++) {
		vec2 jitter = vec2(sampleIndex & 1, sampleIndex >> 1) * 0.5 - 0.25;
		vec2 uv = (gl_FragCoord.xy + offset + jitter) / scale;
		vec3 o = vec3(uv.x, 0.0, 0.0) + up * (uv.y - 0.42) - forward * 6.0;
		float t = 3.0;
		bool hit = false;
		vec3 p;
		for (int k = 0; k < 220; k++) {
			p = o + forward * t;
			float d = detail(p);
			if (d < 0.0012) { hit = true; break; }
			t += d;
			if (t > 13.0) break;
		}
		if (!hit || p.z > 3.6) continue;
		vec3 l, w;
		map(p, l, w);
		if (asking.x >= 0) { color = vec4(w.x / 64.0, w.y / 8.0, w.z / 8.0, 1.0) * 1.0 + vec4(vec3(1.0 / 255.0), 0.0); return; }
		if (only.x >= 0.0 && distance(only, w) > 0.5) continue;
		vec3 n = normalAt(p);
		float near = open(p + n * 0.01, n, 0.5);
		float wide = open(p + n * 0.02, normalize(n + vec3(0, 0.6, 0)), 1.3);
		float crack = cracked(l);
		float mottled = fbm(l * 3.0);
		float fine = fbm(l * 22.0);
		float ash = smoothstep(0.26, 0.74, n.y * 0.52 + mottled * 0.78 + (fine - 0.5) * 0.6) * (1.0 - 0.8 * crack);
		vec3 h = hash(w + 200.0);
		vec3 coal = mix(vec3(0.028, 0.025, 0.024), vec3(0.06, 0.054, 0.05), fine);
		vec3 c;
		if (day == 1) {
			ash = clamp(ash * 1.3 + 0.3, 0.0, 1.0) * (1.0 - 0.75 * crack);
			vec3 pale = mix(vec3(0.5, 0.52, 0.55), vec3(0.8, 0.81, 0.82), fbm(l * 5.0) + 0.25 * h.y);
			vec3 albedo = mix(coal * 1.6 + 0.02, pale, ash);
			float light = 0.24 + 0.62 * clamp(dot(n, normalize(vec3(-0.45, 0.85, -0.5))), 0.0, 1.0) + 0.22 * clamp(n.y, 0.0, 1.0);
			c = albedo * light * mix(vec3(0.34, 0.38, 0.45), vec3(1.0), near) * (0.45 + 0.6 * wide) * 1.18;
			if (stage > 0) {
				float heat = (w.x > 39.0 ? 0.1 : 0.0) + clamp(0.24 + crack * 0.16 + (1.0 - near) * 0.3 + (mottled - 0.5) * 1.5 - n.y * 0.22, 0.0, 0.92);
				c = mix(c, blackbody(heat + 0.08), smoothstep(0.16, 0.42, heat));
			}
		} else {
			vec3 pale = mix(vec3(0.14, 0.135, 0.135), vec3(0.4, 0.38, 0.365), fbm(l * 5.0) + 0.25 * h.y);
			vec3 albedo = mix(coal, pale, ash);
			float moon = 0.1 + 0.55 * clamp(dot(n, normalize(vec3(-0.5, 0.8, 0.1))), 0.0, 1.0);
			c = albedo * moon * (w.x > 39.0 ? 0.35 : 0.7) * vec3(0.94, 0.88, 0.88) * near * (0.35 + 0.65 * wide);
			float own = h.x;
			float a = p.x / COLUMNS * 6.2831853;
			float region = 0.5 + 0.26 * sin(a * 3.0 + 0.4 + p.z * 0.5) + 0.24 * sin(a * 5.0 + 2.0 - p.z * 0.4);
			float under = clamp(0.5 - n.y * 0.75, 0.0, 1.0);
			float inside = (1.0 - wide) * 0.75 + (1.0 - near) * 0.45;
			float low = smoothstep(1.5, 0.0, p.y);
			float heat = -0.42 + inside * 0.5 + under * 0.24 + low * 0.12 + (own - 0.5) * 0.3 + (mottled - 0.5) * 1.15 + (fine - 0.5) * 0.18
				+ region * 0.4 - ash * 0.36 + crack * (0.07 + 0.09 * own) * smoothstep(0.1, 0.5, inside + under * 0.4);
			if (w.x > 39.0) heat = 0.34 + (mottled - 0.5) * 1.3 + under * 0.2 + crack * 0.22 - ash * 0.12;
			float level = stage == 0 ? -0.42 : stage == 1 ? -0.24 : 0.02;
			if (w.x > 39.0) level = level * 0.62 + 0.05;
			c += blackbody(heat + level) * (0.75 + 0.25 * fine);
			// Light thrown on neighbors by the gaps.
			c += (albedo + 0.015) * vec3(1.0, 0.2, 0.05) * smoothstep(0.1, 0.7, inside) * region * (stage == 0 ? 0.02 : stage == 1 ? 0.1 : 0.38);
		}
		total += c; cover += 1.0;
	}
	vec3 c = cover > 0.0 ? total / cover : vec3(0.0);
	c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
	color = vec4(c, cover / 4.0);
}

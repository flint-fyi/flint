// A wall of brushed paint, for making the two gray textures in kits/glow/paint/. Themes color them with CSS and never run this.
// part=tone says how much of the second color each stroke carries. part=relief is the light on the ridges the bristles left.
import { covering, program } from "./stage.mjs";

const SIZE = [1500, 1000];
const strokes = `
uniform vec2 size;
uniform float seed;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21) + seed * .137); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .28 + noise(p * 4.3 + 3.) * .17; }

void main() {
	vec2 p = gl_FragCoord.xy / size * vec2(${SIZE.join(", ")});
	float height = .2 + .1 * noise(p * vec2(.006, .12));
	float tone = .35 + .3 * fbm(p * .003);
	for (int layer = 0; layer < 9; layer++) {
		float l = float(layer);
		float grow = 1.35 - l * .07;
		vec2 cell = vec2(620., 230.) * grow;
		vec2 shift = vec2(hash(vec2(l, 1.)), hash(vec2(l, 2.))) * cell;
		vec2 base = floor((p + shift) / cell);
		for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
			vec2 id = base + vec2(x, y);
			float r = hash(id + l * 17.3);
			if (r > .56) continue;
			vec2 middle = (id + vec2(hash(id + l + 3.1), hash(id + l + 5.7))) * cell - shift;
			float angle = -.34 + (fbm(middle * .0016 + 2.) - .5) * 2.3 + (hash(id + l * 3. + 9.) - .5) * .5;
			vec2 along = vec2(cos(angle), sin(angle));
			vec2 d = p - middle;
			// The arm that paints it swings, so a stroke bends a little.
			float a = dot(d, along), b = dot(d, vec2(-along.y, along.x));
			float reach = cell.x * (.62 + .5 * hash(id + l + 1.3));
			b += (hash(id + l + 8.) - .5) * a * a / reach * .5;
			float wide = cell.y * (.42 + .3 * hash(id + l + 2.2));
			float s = b / wide;
			if (abs(a) > reach || abs(s) > 1.08) continue;
			float n = hash(id + l * 7.7) * 90.;
			// Every bristle leaves its own groove, which wanders a little along the way.
			float wander = noise(vec2(a * .006, n)) * .1;
			float fine = noise(vec2(a * .0032 + n, (s + wander) * 24. + n));
			float hair = noise(vec2(a * .01 + n, (s + wander) * 66. + n));
			float bristle = fine * .62 + hair * .38;
			float edge = 1. - smoothstep(.82 + .24 * bristle, .9 + .24 * bristle, abs(s) + .1);
			float t = a / reach * .5 + .5;
			// It starts loaded and ends dry, where the grooves show what's underneath.
			float dry = smoothstep(.5, 1., t) * .95;
			float start = smoothstep(0., .02, t - .05 * noise(vec2(s * 7. + n, 2.)) - .02 * hair);
			float laid = start * edge * smoothstep(dry - .12, dry + .1, bristle * 1.12 + .02);
			if (laid <= .01) continue;
			float ridge = smoothstep(.62, .95, abs(s)) * .26 * (1. - t * .6);
			float mine = .35 + bristle * .5 + ridge + .22 * exp(-t * 16.);
			float hue = clamp(hash(id + l * 5.1) * 1.05 - .02 + (fine - .5) * .5 + (noise(vec2(a * .001 + n, s * 5.)) - .5) * .5, 0., 1.);
			height = mix(height, mine, laid);
			tone = mix(tone, hue, laid * .9);
		}
	}
	color = vec4(height, tone, 0, 1);
}`;

const finish = `
uniform sampler2D from;
uniform float relief;
out vec4 color;
float at(ivec2 p) { return texelFetch(from, clamp(p, ivec2(0), textureSize(from, 0) - 1), 0).r; }
void main() {
	ivec2 p = ivec2(gl_FragCoord.xy);
	if (relief < .5) {
		float t = texelFetch(from, p, 0).g;
		color = vec4(vec3(smoothstep(.02, .98, t)), 1);
		return;
	}
	float dx = at(p + ivec2(1, 0)) - at(p - ivec2(1, 0)) + .5 * (at(p + ivec2(2, 0)) - at(p - ivec2(2, 0)));
	float dy = at(p + ivec2(0, 1)) - at(p - ivec2(0, 1)) + .5 * (at(p + ivec2(0, 2)) - at(p - ivec2(0, 2)));
	vec3 n = normalize(vec3(-dx * 1.5, -dy * 1.5, 1.));
	float lit = dot(n, normalize(vec3(-.5, .72, .62)));
	float flat1 = .62 / length(vec3(-.5, .72, .62));
	float v = .5 + (lit - flat1) * .5;
	v += (at(p) - .55) * .22;
	color = vec4(vec3(clamp(v, 0., 1.)), 1);
}`;

export default {
	size: SIZE,
	make(gl, state) {
		gl.getExtension("EXT_color_buffer_float");
		const painted = program(gl, covering, strokes);
		const finished = program(gl, covering, finish);
		const buffer = gl.createFramebuffer();
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, state.width, state.height);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		return {
			draw(now) {
				gl.viewport(0, 0, now.width, now.height);
				gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
				gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
				gl.useProgram(painted.made);
				gl.uniform2f(painted.at.size, now.width, now.height);
				gl.uniform1f(painted.at.seed, now.seed ?? 3);
				gl.drawArrays(gl.TRIANGLES, 0, 3);
				gl.bindFramebuffer(gl.FRAMEBUFFER, null);
				gl.useProgram(finished.made);
				gl.uniform1f(finished.at.relief, now.part === "relief" ? 1 : 0);
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			},
		};
	},
};

// The stone's edge from very close, with the light coming up from behind it. Only ever used as a still picture.
import { covering, program } from "./stage.mjs";
import { pages } from "./halo.mjs";

const SIZE = [1800, 520];
const fragment = `
uniform vec2 size;
uniform float dark;
uniform vec3 page;
uniform float deep;
out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Shallow bites along the edge, where small flakes came off. Gives the bite's depth here and which one it is.
vec2 bite(float x, float wide, float seed) {
	float cell = floor(x / wide);
	float best = 0., which = 0.;
	for (float i = -1.; i <= 1.; i++) {
		float c = cell + i;
		float middle = (c + .5 + (hash(vec2(c, seed)) - .5) * .5) * wide;
		float half1 = wide * (.42 + .4 * hash(vec2(c, seed + 1.)));
		float s = (x - middle) / half1;
		float d = (1. - s * s) * (.5 + .9 * hash(vec2(c, seed + 2.)));
		if (d > best) { best = d; which = c; }
	}
	return vec2(best, which);
}
void main() {
	vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) * (${SIZE[0].toFixed(1)} / size.x);
	float x = (p.x - 900.) / 900.;
	vec2 big = bite(p.x + 40., 230., 3.);
	vec2 little = bite(p.x, 74., 8.);
	float limb = deep + x * x * 128. + big.x * 7. + little.x * 2.2;
	float slope = 1. / sqrt(1. + pow(x * .28, 2.));
	float d = (p.y - limb) * slope;
	float along = exp(-pow((x + .16) / .56, 2.));
	vec3 c = page;
	float grain = (hash(gl_FragCoord.xy) - .5) / 255. * 1.5;
	float cover = smoothstep(-.6, .6, d);
	if (dark > .5) {
		float o = max(0., -d);
		vec3 glow = vec3(1., .94, .86) * (exp(-o / 5.) * 1.1 + exp(-o / 20.) * .32) + vec3(.72, .7, .7) * exp(-o / 62.) * .2 + vec3(.36, .37, .41) * exp(-o / 170.) * .16;
		vec3 above = page + glow * (.03 + .97 * along);
		float i = max(0., d);
		// The flakes lean, and each ends softly in the next.
		float turn = noise(vec2((p.x + i * 1.3) * .011, 4.)) * .6 + .4 * hash(vec2(bite(p.x + 40. + i * .8, 230., 3.).y, 4.));
		float ripple = .5 + .5 * cos(i * .2 + noise(vec2(p.x * .012, i * .03)) * 5. + turn * 6.);
		float lines = noise(vec2(p.x * .22 + i * (turn - .5) * .2, i * .02));
		vec3 below = page + vec3(1., .47, .13) * exp(-i / 6.) * .95 * along + vec3(.9, .42, .16) * exp(-i / 26.) * .26 * along;
		below += vec3(.62, .64, .68) * exp(-i / 58.) * (.09 + .13 * turn) * (.55 + .3 * ripple + .3 * lines) * along;
		c = mix(above, below, cover);
	} else {
		float o = max(0., -d);
		vec3 above = page - vec3(.2, .195, .185) * (exp(-o / 9.) * .85 + exp(-o / 42.) * .5 + exp(-o / 130.) * .3) * (.12 + .88 * along);
		float i = max(0., d);
		// The flakes lean, and each ends softly in the next.
		float turn = noise(vec2((p.x + i * 1.3) * .011, 4.)) * .6 + .4 * hash(vec2(bite(p.x + 40. + i * .8, 230., 3.).y, 4.));
		float ripple = .5 + .5 * cos(i * .2 + noise(vec2(p.x * .012, i * .03)) * 5. + turn * 6.);
		vec3 below = page - vec3(.1, .1, .098) * exp(-i / 64.) * (.15 + .75 * turn) * (.7 + .3 * ripple) * along;
		below = mix(below, vec3(1., .72, .45), exp(-i / 7.) * .85 * (.15 + .85 * along));
		below = mix(below, vec3(1., .86, .72), exp(-i / 30.) * .3 * along);
		c = mix(above, below, cover);
	}
	color = vec4(c + grain, 1);
}`;

export default {
	size: SIZE,
	make(gl) {
		const arc = program(gl, covering, fragment);
		return {
			draw(now) {
				gl.viewport(0, 0, now.width, now.height);
				gl.useProgram(arc.made);
				gl.uniform2f(arc.at.size, now.width, now.height);
				gl.uniform1f(arc.at.dark, now.mode === "dark" ? 1 : 0);
				gl.uniform1f(arc.at.deep, now.part === "high" ? 44 : 170);
				gl.uniform3fv(arc.at.page, pages[now.mode]);
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			},
		};
	},
};

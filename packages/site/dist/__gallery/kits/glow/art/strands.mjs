// Hundreds of fine lines in one twisting band, like heat rising off a road. Every line is real geometry, so it stays crisp.
// The band turns over on itself three times. Where it's edge-on the lines bunch up and glow, and where it's flat they fan out.
import { program } from "./stage.mjs";

const SIZE = [1600, 1000];
const LINES = 190;
const STEPS = 220;
export const pages = { dark: [0.047, 0.063, 0.133], light: [1, 1, 1] };

const vertex = `
uniform vec2 size;
uniform vec3 fit;
uniform vec3 pointer;
uniform float turn;
uniform float thick;
uniform float narrow;
out vec2 place;
out float side;
out float face;
const float TAU = 6.2831853;

vec2 path(float u, float v) {
	// The middle of the band climbs from the lower left to the upper right.
	float x = mix(-140., 1740., u);
	float rise = smoothstep(.22, .84, u);
	float y = mix(842., 238., rise) + sin(u * TAU * 1.3 + 2.6) * 54. + sin(u * TAU * 2.1 + turn * .8) * 20.;
	float twist = u * TAU * .86 + 1.02 + v * 1.12 + turn * .55;
	float width = 150. + 150. * smoothstep(.34, .86, u) + 40. * smoothstep(.3, .0, u);
	float across = sin(twist) * v + .3 * sin(twist * 2. + v * 2.4);
	// The lines lean, so the two faces cross and weave instead of running side by side.
	x += v * 120. * cos(twist * .9) + 46. * sin(v * 3. + u * 5.);
	y += across * width;
	y += 9. * sin(u * TAU * 5. + v * 5.2 + turn * 2.);
	// The band is lifted and spread a little where the pointer rests.
	vec2 away = vec2(x, y) - pointer.xy;
	float near = exp(-dot(away, away) / (2. * 210. * 210.)) * pointer.z;
	y += near * (away.y * .42 + 34. * sin(v * 6. + u * 9. + turn * 3.));
	x += near * 26. * cos(v * 5.);
	if (narrow > .5) return vec2(x * 1.125, 128. + (y - 548.) * .27);
	return vec2(x, y);
}

void main() {
	float v = (float(gl_InstanceID) + .5) / float(${LINES}) * 2. - 1.;
	float u = float(gl_VertexID / 2) / float(${STEPS});
	side = float(gl_VertexID % 2) * 2. - 1.;
	vec2 a = path(u, v), b = path(u + .002, v);
	vec2 along = normalize(b - a);
	float wide = thick * .5 + .75 / fit.x;
	a += vec2(-along.y, along.x) * side * wide;
	side *= wide * fit.x;
	place = vec2(u, v);
	face = cos(u * TAU * .86 + 1.02 + v * 1.12 + turn * .55);
	vec2 pixel = a * fit.x + fit.yz;
	gl_Position = vec4(pixel.x / size.x * 2. - 1., 1. - pixel.y / size.y * 2., 0, 1);
}`;

const fragment = `
uniform float dark;
uniform float thick;
uniform vec3 fit;
in vec2 place;
in float side;
in float face;
out vec4 color;

vec3 mixed(float t) {
	vec3 coral = dark > .5 ? vec3(1., .47, .36) : vec3(1., .36, .25);
	vec3 magenta = dark > .5 ? vec3(1., .26, .62) : vec3(.88, .08, .5);
	vec3 blue = dark > .5 ? vec3(.3, .56, 1.) : vec3(.1, .27, .95);
	return t < .5 ? mix(coral, magenta, smoothstep(0., .5, t)) : mix(magenta, blue, smoothstep(.5, 1., t));
}

void main() {
	float half1 = thick * .5 * fit.x;
	float cover = clamp(half1 + .5 - abs(side), 0., 1.) * min(1., thick * fit.x);
	float t = clamp(.5 + place.y * .52 + (place.x - .5) * .34, 0., 1.);
	vec3 tint = mixed(t);
	// The far face is fainter, so the near one reads as in front.
	float strength = mix(.34, .86, smoothstep(-.6, .7, face));
	strength *= mix(.75, 1., smoothstep(.0, .35, fract(place.y * 6.5)));
	color = vec4(tint, cover * strength * (dark > .5 ? .98 : .8));
}`;

export default {
	size: SIZE,
	sizes: { narrow: [1800, 250] },
	pull: 1.8,
	make(gl, state) {
		const lines = program(gl, vertex, fragment);
		let turn = 0;
		return {
			step(now, time) {
				turn += time * 0.16 * now.influence;
				return false;
			},
			draw(now) {
				gl.bindFramebuffer(gl.FRAMEBUFFER, null);
				gl.viewport(0, 0, now.width, now.height);
				gl.clearColor(...pages[now.mode], 1);
				gl.clear(gl.COLOR_BUFFER_BIT);
				gl.enable(gl.BLEND);
				gl.blendFuncSeparate(gl.SRC_ALPHA, now.mode === "dark" ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
				gl.useProgram(lines.made);
				gl.uniform2f(lines.at.size, now.width, now.height);
				gl.uniform3f(lines.at.fit, now.fit.scale * now.density, now.fit.x * now.density, now.fit.y * now.density);
				gl.uniform3f(lines.at.pointer, now.x, now.y, now.influence);
				gl.uniform1f(lines.at.turn, turn);
				gl.uniform1f(lines.at.thick, 1.05);
				gl.uniform1f(lines.at.narrow, now.part === "narrow" ? 1 : 0);
				gl.uniform1f(lines.at.dark, now.mode === "dark" ? 1 : 0);
				gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, LINES);
			},
		};
	},
};

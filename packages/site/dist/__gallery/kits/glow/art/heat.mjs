// Flat bands of color with hard edges, like a map of heat. Where the pointer has been stays warm for a while.
import { covering, program } from "./stage.mjs";

const SIZE = [1600, 1000];
const TRAIL = 14;
const hex = (value) => [1, 3, 5].map((at) => Number.parseInt(value.slice(at, at + 2), 16) / 255);

// From cold to hot.
export const bands = {
	dark: ["#080b22", "#0e1138", "#1a144f", "#2c155f", "#431566", "#5d1462", "#761655", "#8e1a42", "#a4242f"],
	light: ["#e6f3fc", "#d6eef7", "#d5f1e6", "#e3f5cf", "#f7f5b8", "#ffe99c", "#ffd591", "#ffbf92", "#ffa99b"],
};

const fragment = `
uniform vec2 size;
uniform vec3 fit;
uniform vec3 colors[9];
uniform vec3 trail[${TRAIL}];
uniform float flow;
out vec4 color;

vec2 turned(vec2 p) { return vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * f * (f * (f * 6. - 15.) + 10.);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float heat(vec2 p) {
	vec2 q = p / 1000.;
	// Long folds that run across the slope, then smaller ones on them.
	vec2 warp = vec2(noise(q * 1.25 + 3.1 + flow * .13), noise(q * 1.25 + 21.7 - flow * .1)) - .5;
	vec2 r = q + warp * .75;
	float land = noise(turned(r) * vec2(1.5, 2.3) + 4.2) - .5;
	float small = noise(r * 4.2 + 8.) - .5;
	float slope = dot(q - vec2(.62, .52), vec2(.62, .72));
	float h = .425 + slope * .74 + land * .62 + small * .1;
	// One hot place, low on the right.
	vec2 core = (q - vec2(1.3, .74)) / vec2(.34, .26);
	h += .2 * exp(-dot(core, core));
	for (int i = 0; i < ${TRAIL}; i++) {
		vec2 away = (p - trail[i].xy) / 150.;
		h += trail[i].z * exp(-dot(away, away));
	}
	return h;
}

void main() {
	vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
	vec2 at = (pixel - fit.yz) / fit.x;
	float h = clamp(heat(at), 0., .999) * 9.;
	float edge = max(fwidth(h), 1e-4);
	float band = floor(h);
	float into = smoothstep(0., 1., clamp((h - band) / edge, 0., 1.));
	vec3 upper = colors[int(clamp(band, 0., 8.))];
	vec3 lower = colors[int(clamp(band - 1., 0., 8.))];
	color = vec4(mix(lower, upper, into), 1);
}`;

export default {
	size: SIZE,
	pull: 2.4,
	make(gl, state) {
		const map = program(gl, covering, fragment);
		const colors = new Float32Array(bands[state.mode].flatMap(hex));
		const trail = new Float32Array(TRAIL * 3);
		let flow = 0;
		let next = 0;
		let from;
		return {
			enter() {
				from = undefined;
			},
			step(now, time) {
				flow += time * 0.35 * now.influence;
				// Leaves warmth along the way, which takes about eight seconds to cool.
				if (!from || Math.hypot(now.x - from.x, now.y - from.y) > 70) {
					next = (next + 1) % TRAIL;
					from = { x: now.x, y: now.y };
					trail.set([now.x, now.y, 0], next * 3);
				}
				let warm = false;
				for (let index = 0; index < TRAIL; index += 1) {
					const at = index * 3 + 2;
					if (index === next && now.influence > 0) {
						trail[at] += (0.24 * now.influence - trail[at]) * Math.min(1, time * 0.9);
						// It keeps warming for a moment where the pointer rests.
						warm ||= trail[at] < 0.225;
						continue;
					}
					trail[at] *= Math.exp(-time / 2.6);
					if (trail[at] < 0.002) {
						trail[at] = 0;
					}
					warm ||= trail[at] > 0;
				}
				return warm;
			},
			draw(now) {
				gl.viewport(0, 0, now.width, now.height);
				gl.useProgram(map.made);
				gl.uniform2f(map.at.size, now.width, now.height);
				gl.uniform3f(map.at.fit, now.fit.scale * now.density, now.fit.x * now.density, now.fit.y * now.density);
				gl.uniform3fv(map.at.colors, colors);
				gl.uniform3fv(map.at.trail, trail);
				gl.uniform1f(map.at.flow, flow);
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			},
		};
	},
};

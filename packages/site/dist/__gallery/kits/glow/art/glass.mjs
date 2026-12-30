// Slow color behind a wall of vertical glass ribs. Each rib is a lens: it squeezes a wide slice of what's behind it into its own width,
// so the colors step from rib to rib and turn over inside each one.
import { covering, program } from "./stage.mjs";

const SIZE = [1100, 1000];
const RIB = 44;

const fragment = `
uniform vec2 size;
uniform vec3 fit;
uniform vec3 pointer;
uniform float drift;
uniform float dark;
out vec4 color;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec3 behind(vec2 p) {
	// The pointer pushes the colors apart, gently.
	vec2 away = p - pointer.xy;
	float near = exp(-dot(away, away) / (2. * 300. * 300.)) * pointer.z;
	p -= vec2(away.x * .8, away.y * 1.15) * near;
	vec2 q = p / 1000.;
	q += vec2(sin(q.y * 4.1 + drift * .5 + 1.3), sin(q.x * 3.4 - drift * .4)) * .085;
	q += vec2(sin(q.y * 9. - drift * .3), cos(q.x * 7. + drift * .6)) * .022;
	// Four soft bodies of color, one over the other.
	float sweep = q.x * .62 + q.y * .9;
	float one = smoothstep(.2, .8, sweep + .16 * sin(q.x * 5. + 1.));
	float two = smoothstep(.52, .2, length((q - vec2(.8, .27)) * vec2(1., 1.25)));
	float three = smoothstep(.42, .06, length((q - vec2(.27, .66)) * vec2(1.05, .85)));
	float four = smoothstep(.36, .02, length((q - vec2(.86, .86)) * vec2(.9, 1.2)));
	vec3 c;
	if (dark > .5) {
		c = mix(vec3(.05, .055, .17), vec3(.25, .04, .15), one);
		c = mix(c, vec3(.045, .13, .33), two);
		c = mix(c, vec3(.42, .075, .19), three * .95);
		c = mix(c, vec3(.17, .07, .34), four);
		c += vec3(.34, .15, .1) * pow(max(0., three - .45), 1.4);
		c += vec3(.02, .07, .12) * pow(two, 3.);
	} else {
		c = mix(vec3(1., .87, .76), vec3(.985, .66, .68), one);
		c = mix(c, vec3(.55, .78, .985), two);
		c = mix(c, vec3(1., .62, .47), three * .85);
		c = mix(c, vec3(.79, .74, .985), four);
		c = mix(c, vec3(1., .95, .87), pow(max(0., 1. - length((q - vec2(.42, .16)) * vec2(1.6, 2.2)) * 2.), 1.) * .8);
	}
	return c;
}

void main() {
	vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
	vec2 at = (pixel - fit.yz) / fit.x;
	float rib = floor(at.x / ${RIB.toFixed(1)});
	float t = fract(at.x / ${RIB.toFixed(1)}) * 2. - 1.;
	// A half-round rib, so the bend grows quickly towards its sides.
	float height = sqrt(max(0., 1. - t * t * .94));
	float slope = t / max(height, .3);
	float middle = (rib + .5) * ${RIB.toFixed(1)};
	vec3 c = vec3(0);
	// A little of the light spreads by color.
	for (int i = 0; i < 3; i++) {
		float bend = -slope * (112. + float(i) * 7.);
		vec3 seen = (behind(vec2(middle + bend, at.y + slope * slope * 5.)) + behind(vec2(middle + bend * 1.14, at.y + 7.)) + behind(vec2(middle + bend * .86, at.y - 7.))) / 3.;
		c[i] = seen[i];
	}
	float soft = fwidth(t);
	// Where the ribs meet, and the light that runs down their left shoulders.
	float seam = smoothstep(.86, 1., abs(t));
	float shoulder = exp(-pow((t + .62) / .17, 2.));
	float right = exp(-pow((t - .8) / .1, 2.));
	if (dark > .5) {
		c *= .72 + .5 * height;
		c *= 1. - .5 * seam;
		c += (c * .9 + .012) * shoulder * .7;
		c += (c + .01) * right * .28;
	} else {
		c *= 1. - .075 * seam - .05 * smoothstep(.1, 1., t);
		c = mix(c, vec3(1), shoulder * .42 + right * .13);
	}
	color = vec4(c + (hash(gl_FragCoord.xy) - .5) * (dark > .5 ? .012 : .014), 1);
}`;

export default {
	size: SIZE,
	pull: 1.5,
	make(gl) {
		const glass = program(gl, covering, fragment);
		let drift = 0;
		return {
			step(now, time) {
				drift += time * 0.6 * now.influence;
				return false;
			},
			draw(now) {
				gl.viewport(0, 0, now.width, now.height);
				gl.useProgram(glass.made);
				gl.uniform2f(glass.at.size, now.width, now.height);
				gl.uniform3f(glass.at.fit, now.fit.scale * now.density, now.fit.x * now.density, now.fit.y * now.density);
				gl.uniform3f(glass.at.pointer, now.x, now.y, now.influence);
				gl.uniform1f(glass.at.drift, drift);
				gl.uniform1f(glass.at.dark, now.mode === "dark" ? 1 : 0);
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			},
		};
	},
};

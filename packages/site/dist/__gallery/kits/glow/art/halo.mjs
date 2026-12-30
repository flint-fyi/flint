// A knapped flint: a rounded nodule with bowl-shaped flakes struck off it, which is what gives real flint its ridges and ripples.
// Its shape is worked out once. After that only the light on it is drawn again.
import { covering, program } from "./stage.mjs";

const SIZE = [1440, 860];
const CENTER = [720, 418];
const RADIUS = 268;

function random(seed) {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

const body = [0.82, 1.1, 0.56];

// Each scar is a ball, by its center and size, and the point it was struck from.
function scars(seed = 5) {
	const next = random(seed);
	const balls = [];
	const strikes = [];
	function strike(direction, size, depth, ripples) {
		const length = Math.hypot(...direction);
		const unit = direction.map((value) => value / length);
		const surface = 1 / Math.hypot(...unit.map((value, axis) => value / body[axis]));
		balls.push(...unit.map((value) => value * (surface - depth + size)), size);
		// Struck from the edge of the flake that's nearest the stone's outline.
		const outward = [unit[0] + (next() - 0.5) * 0.5, unit[1] + (next() - 0.5) * 0.5, 0];
		const flat = Math.hypot(...outward) || 1;
		strikes.push(...outward.map((value, axis) => (value / flat) * body[axis] * 1.02), ripples);
	}
	// Two long cuts bring it to a point.
	strike([-0.8, 0.62, 0.34], 2.6, 0.2, 30);
	strike([0.86, 0.5, 0.3], 2.2, 0.21, 34);
	// The large flakes across its face, from few directions and of very different sizes.
	const large = 13;
	for (let index = 0; index < large; index += 1) {
		const z = 0.96 - (index / large) * 0.72;
		const turn = index * 2.39996 + (next() - 0.5) * 1.5;
		const across = Math.sqrt(1 - z * z);
		strike([across * Math.cos(turn), across * Math.sin(turn), z], 0.5 + next() ** 2 * 1.9, 0.045 + next() * 0.12, 24 + next() * 26);
	}
	// Then small ones all along the edge, where it was sharpened.
	const small = 21;
	for (let index = 0; index < small; index += 1) {
		const turn = ((index + next() * 0.8) / small) * Math.PI * 2;
		strike([Math.cos(turn), Math.sin(turn), 0.16 + next() * 0.34], 0.16 + next() * 0.2, 0.03 + next() * 0.05, 60 + next() * 40);
	}
	return { balls: new Float32Array(balls), count: balls.length / 4, strikes: new Float32Array(strikes) };
}

const shape = (count) => `
uniform vec4 balls[${count}];
uniform vec4 strikes[${count}];
uniform vec2 size;
layout(location = 0) out vec4 facing;
layout(location = 1) out vec4 facts;
const vec3 body = vec3(${body.join(", ")});
const mat2 lean = mat2(0.951, -0.309, 0.309, 0.951);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3. - 2. * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Where a ray from one side first meets what's left of the stone.
bool enter(vec3 from, vec3 along, out float at, out int which) {
	vec3 o = from / body, d = along / body;
	float a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1.;
	float inside = b * b - a * c;
	which = -1;
	if (inside < 0.) return false;
	float reach = sqrt(inside);
	at = (-b - reach) / a;
	float end = (-b + reach) / a;
	for (int pass = 0; pass < 9; pass++) {
		bool moved = false;
		for (int i = 0; i < ${count}; i++) {
			vec3 q = from + along * at - balls[i].xyz;
			float near = dot(q, q) - balls[i].w * balls[i].w;
			if (near < -1e-4) {
				float m = dot(q, along);
				at += -m + sqrt(m * m - near);
				which = i;
				moved = true;
			}
		}
		if (at > end) return false;
		if (!moved) break;
	}
	return true;
}

void main() {
	vec2 p = (gl_FragCoord.xy / size * 2. - 1.) * 1.25;
	p = lean * p;
	float front, back;
	int hit, behind;
	facing = vec4(0, 0, 1, 0);
	facts = vec4(0);
	if (!enter(vec3(p, 3.), vec3(0, 0, -1), front, hit)) return;
	bool closed = enter(vec3(p, -3.), vec3(0, 0, 1), back, behind);
	vec3 point = vec3(p, 3. - front);
	float thick = closed ? max(0., 6. - front - back) : 0.;
	vec3 normal;
	float grain = noise(p * 60.) * .5 + noise(p * 140.) * .5;
	if (hit < 0) {
		// The nodule's own chalky skin, where nothing was struck off.
		normal = normalize(point / (body * body));
		normal = normalize(normal + vec3(noise(p * 38.) - .5, noise(p * 38. + 9.) - .5, 0) * .34);
		facts = vec4(1, 0, grain, thick);
	} else {
		normal = normalize(balls[hit].xyz - point);
		vec3 away = point - strikes[hit].xyz;
		float distance = length(away);
		// Ripples spread from where it was struck and die out.
		float wave = distance * strikes[hit].w + noise(p * 5. + float(hit) * 3.) * 2.2;
		float strength = .1 * exp(-distance * 1.2) * smoothstep(.03, .3, distance);
		// Fine lines that point back at the strike.
		vec2 flat2 = away.xy;
		float turn = atan(flat2.y, flat2.x);
		float hackle = (noise(vec2(turn * 46., distance * 3.)) - .5) * .05;
		vec3 radial = away / max(distance, .001);
		vec3 side = normalize(cross(radial, normal));
		normal = normalize(normal + radial * cos(wave) * strength + side * hackle);
		facts = vec4(0, fract(float(hit) * .618), grain, thick);
	}
	normal.xy = normal.xy * lean;
	facing = vec4(normal, 1);
}`;

const soften = `
uniform sampler2D from;
uniform vec2 along;
out vec4 color;
void main() {
	ivec2 size = textureSize(from, 0);
	vec2 at = gl_FragCoord.xy / vec2(size);
	vec4 total = vec4(0);
	float weights = 0.;
	for (int i = -24; i <= 24; i++) {
		float w = exp(-float(i * i) / 200.);
		total += texture(from, at + along * float(i) / vec2(size)) * w;
		weights += w;
	}
	color = total / weights;
}`;

const small = `
uniform sampler2D facing;
uniform sampler2D facts;
out vec4 color;
void main() {
	// The stone in the middle third, with room around it for its glow.
	vec2 at = (gl_FragCoord.xy / 256. - .5) * 3. + .5;
	float solid = texture(facing, at).a;
	if (any(lessThan(at, vec2(0))) || any(greaterThan(at, vec2(1)))) solid = 0.;
	color = vec4(solid);
}`;

const light = `
uniform sampler2D facing;
uniform sampler2D facts;
uniform sampler2D near;
uniform sampler2D middle;
uniform sampler2D far;
uniform vec2 size;
uniform vec3 fit;
uniform vec3 aim;
uniform float dark;
uniform vec3 page;
out vec4 color;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec2 room(vec2 at) { return at / 3. / 1.25 * .5 + .5; }

vec3 stone(vec2 at, vec2 step) {
	vec4 f = texture(facing, at);
	vec4 g = texture(facts, at);
	vec3 n = normalize(f.xyz);
	// How sharply the surface turns here: ridges are thin and catch the light.
	vec3 right = texture(facing, at + vec2(step.x, 0)).xyz, up = texture(facing, at + vec2(0, step.y)).xyz;
	float ridge = clamp(length(right - n) + length(up - n), 0., 1.) * f.a;
	vec2 l = normalize(aim.xy + 1e-5);
	float side = dot(n.xy, l);
	float grazing = 1. - n.z;
	float thin = exp(-g.w * 7.);
	vec3 result;
	if (dark > .5) {
		// Lit only from behind: dark glass whose slopes catch the light on the side it comes from.
		vec3 from = normalize(vec3(l, .16));
		vec3 half1 = normalize(from + vec3(0, 0, 1));
		float gloss = pow(max(dot(n, half1), 0.), 26.);
		float sheen = pow(max(dot(n, normalize(vec3(l * 1.25, .5) + vec3(0, 0, 1))), 0.), 7.);
		float rim = pow(grazing, 2.4) * smoothstep(-.25, .8, side);
		float other = pow(grazing, 4.) * smoothstep(0., .9, -side) * .16;
		result = vec3(.024, .025, .028) + vec3(.085, .088, .098) * pow(max(dot(n, normalize(vec3(l * .9, .55))), 0.), 1.6);
		result += vec3(.03, .034, .042) * pow(max(dot(n, normalize(vec3(-l, .35))), 0.), 3.);
		result += vec3(.62, .64, .68) * gloss * .85 + vec3(.3, .31, .34) * sheen * .42;
		result += vec3(1., .985, .96) * rim * 1.05 + vec3(.6, .66, .78) * other;
		result += vec3(.9, .9, .92) * ridge * (.1 + .5 * smoothstep(-.1, .8, side));
		result += vec3(1., .47, .13) * thin * (.12 + 1.15 * smoothstep(-.35, .7, side));
		result = mix(result, result * 1.15 + vec3(.035, .034, .033) + .16 * rim, g.x);
		result *= .93 + .14 * g.z;
	} else {
		vec3 from = normalize(vec3(l * .82, .72));
		float key = max(dot(n, from), 0.);
		float gloss = pow(max(dot(n, normalize(from + vec3(0, 0, 1))), 0.), 34.);
		float sky = n.y * .5 + .5;
		result = vec3(.4, .405, .42) + vec3(.47, .465, .455) * pow(key, 1.15) + vec3(.1, .105, .115) * sky;
		result += gloss * .16 + ridge * .22;
		result -= vec3(.16, .155, .14) * pow(grazing, 1.6) * smoothstep(.2, -.9, side);
		result = mix(result, vec3(1., .72, .46), clamp(thin * (.3 + .55 * smoothstep(-.6, .7, side)), 0., .8));
		result = mix(result, vec3(.93, .925, .91) * (.72 + .3 * key), g.x * .75);
		result *= .985 + .03 * g.z;
	}
	return result;
}

void main() {
	vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
	vec2 at = ((pixel - fit.yz) / fit.x - vec2(${CENTER.join(", ")})) / ${RADIUS.toFixed(1)};
	at.y = -at.y;
	vec2 l = aim.xy;
	vec3 result = page;
	float grainy = (hash(gl_FragCoord.xy) - .5) / 255.;
	if (dark > .5) {
		// The light stands behind the stone and leans the way it's coming from.
		float a = texture(near, room(at - l * .045)).r;
		float b = texture(middle, room(at - l * .1)).r;
		float c = texture(far, room(at - l * .2)).r;
		float lean = .5 + .5 * dot(normalize(at + 1e-5), l);
		result += vec3(1., .93, .84) * pow(a, 1.35) * mix(.1, 1.25, lean * lean);
		result += vec3(.74, .72, .72) * pow(b, 1.5) * mix(.06, .62, lean);
		result += vec3(.3, .31, .35) * pow(c, 1.4) * mix(.3, .8, lean);
	} else {
		// A shadow falls on the page behind, away from the light.
		float a = texture(near, room(at + l * .07 + vec2(0, .03))).r;
		float b = texture(middle, room(at + l * .2 + vec2(0, .1))).r;
		float c = texture(far, room(at + l * .4 + vec2(0, .24))).r;
		result -= vec3(.24, .23, .21) * a * .8 + vec3(.3, .29, .27) * b * .62 + vec3(.24, .235, .22) * c * .5;
	}
	vec2 inside = at / 1.25 * .5 + .5;
	if (all(greaterThan(inside, vec2(0))) && all(lessThan(inside, vec2(1)))) {
		vec2 step = 1. / vec2(textureSize(facing, 0));
		vec2 spread = fwidth(inside) * .25;
		vec3 total = vec3(0);
		float solid = 0.;
		for (int i = 0; i < 4; i++) {
			vec2 q = inside + spread * vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.);
			float a = texture(facing, q).a;
			total += stone(q, step) * a;
			solid += a;
		}
		if (solid > .01) result = mix(result, total / solid, solid / 4.);
	}
	color = vec4(result + grainy, 1);
}`;

function target(gl, width, height, kind, count = 1) {
	const buffer = gl.createFramebuffer();
	gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
	const textures = Array.from({ length: count }, (_, index) => {
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texStorage2D(gl.TEXTURE_2D, 1, kind, width, height);
		for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
			gl.texParameteri(gl.TEXTURE_2D, name, value);
		}
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + index, gl.TEXTURE_2D, texture, 0);
		return texture;
	});
	gl.drawBuffers(textures.map((_, index) => gl.COLOR_ATTACHMENT0 + index));
	return { buffer, height, textures, width };
}

const REST = [-0.62, 0.78];
export const pages = { dark: [0.031, 0.032, 0.035], light: [0.98, 0.98, 0.982] };

export default {
	size: SIZE,
	pull: 1.7,
	make(gl, state) {
		if (!gl.getExtension("EXT_color_buffer_float")) {
			return undefined;
		}
		const made = scars(state.seed);
		const shaped = program(gl, covering, shape(made.count));
		const softened = program(gl, covering, soften);
		const shrunk = program(gl, covering, small);
		const lit = program(gl, covering, light);
		const detail = Math.min(1400, Math.round(RADIUS * 2.5 * state.density * state.fit.scale * 1.6));
		const stone = target(gl, detail, detail, gl.RGBA16F, 2);
		const pass = (which, into, set) => {
			gl.useProgram(which.made);
			gl.bindFramebuffer(gl.FRAMEBUFFER, into?.buffer ?? null);
			gl.viewport(0, 0, into?.width ?? state.width, into?.height ?? state.height);
			set(which.at);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		};
		const use = (at, unit, texture) => {
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.uniform1i(at, unit);
		};
		pass(shaped, stone, (at) => {
			gl.uniform4fv(at.balls, made.balls);
			gl.uniform4fv(at.strikes, made.strikes);
			gl.uniform2f(at.size, detail, detail);
		});
		let previous = target(gl, 256, 256, gl.RGBA8);
		pass(shrunk, previous, (at) => use(at.facing, 0, stone.textures[0]));
		// Three blurs of its outline, each a good deal wider than the last.
		const blurs = [0.16, 0.62, 1.75].map((spread) => {
			const [first, second] = [target(gl, 256, 256, gl.RGBA16F), target(gl, 256, 256, gl.RGBA16F)];
			pass(softened, first, (at) => {
				use(at.from, 0, previous.textures[0]);
				gl.uniform2f(at.along, spread, 0);
			});
			pass(softened, second, (at) => {
				use(at.from, 0, first.textures[0]);
				gl.uniform2f(at.along, 0, spread);
			});
			return second;
		});
		return {
			draw(now) {
				const dx = now.x - CENTER[0];
				const dy = CENTER[1] - now.y;
				const far = Math.hypot(dx, dy) || 1;
				const reach = Math.min(1, far / 260);
				const aim = REST.map((rest, axis) => rest + ((([dx, dy][axis] / far) * reach) - rest) * now.influence);
				pass(lit, undefined, (at) => {
					use(at.facing, 0, stone.textures[0]);
					use(at.facts, 1, stone.textures[1]);
					for (const [index, name] of ["near", "middle", "far"].entries()) {
						use(at[name], index + 2, blurs[index].textures[0]);
					}
					gl.uniform2f(at.size, now.width, now.height);
					gl.uniform3f(at.fit, now.fit.scale * now.density, now.fit.x * now.density, now.fit.y * now.density);
					gl.uniform3f(at.aim, aim[0], aim[1], 0);
					gl.uniform1f(at.dark, now.mode === "dark" ? 1 : 0);
					gl.uniform3fv(at.page, pages[now.mode]);
				});
			},
		};
	},
};

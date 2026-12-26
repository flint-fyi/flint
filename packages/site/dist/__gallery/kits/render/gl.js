// The little WebGL that the drawn themes need: one triangle over the whole canvas and a fragment shader.
const vertex = `#version 300 es
void main() {
	vec2 corner = vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1);
	gl_Position = vec4(corner, 0, 1);
}`;

export function makeContext(canvas, options = {}) {
	return canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "high-performance", premultipliedAlpha: true, ...options }) ?? undefined;
}

export function makeProgram(gl, fragmentSource, vertexSource = vertex) {
	const program = gl.createProgram();
	for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	const locations = new Map();
	return {
		check() {
			if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
				return;
			}
			throw new Error([gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader))].join("\n"));
		},
		// { name: number | number[] | texture unit as { unit } }, by length: 1 to 4 floats, 9 a matrix, more an array of vec4.
		use(values) {
			gl.useProgram(program);
			for (const [name, value] of Object.entries(values)) {
				if (!locations.has(name)) {
					locations.set(name, gl.getUniformLocation(program, name));
				}
				const at = locations.get(name);
				if (typeof value === "number") {
					gl.uniform1f(at, value);
				} else if (value.unit !== undefined) {
					gl.uniform1i(at, value.unit);
				} else if (value.length === 9) {
					gl.uniformMatrix3fv(at, false, value);
				} else if (value.length > 4) {
					gl.uniform4fv(at, value);
				} else {
					gl[`uniform${value.length}fv`](at, value);
				}
			}
		},
	};
}

export function makeTarget(gl, width, height, { filter = gl.LINEAR, format = gl.RGBA16F } = {}) {
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
	for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
		gl.texParameteri(gl.TEXTURE_2D, name, value);
	}
	const buffer = gl.createFramebuffer();
	gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	return { buffer, height, texture, width };
}

export const free = (gl) => gl?.getExtension("WEBGL_lose_context")?.loseContext();

// Same numbers in every browser.
export function seeded(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

// Column by column, as GLSL wants it.
export function turn(x, y, z = 0) {
	const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
	return [cy * cz, sx * sy * cz + cx * sz, -cx * sy * cz + sx * sz, -cy * sz, -sx * sy * sz + cx * cz, cx * sy * sz + sx * cz, sy, -sx * cy, cx * cy];
}

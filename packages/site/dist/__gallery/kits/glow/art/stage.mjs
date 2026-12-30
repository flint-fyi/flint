// Runs a piece of art on a canvas over its still picture. Nothing is set up until the pointer first stays over it,
// a frame is drawn only while something is changing, and everything is freed once it's been off screen for a while.
const WAIT = 260;
const EASE = 1.5;

export function program(gl, vertex, fragment) {
	const made = gl.createProgram();
	for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
		const shader = gl.createShader(type);
		gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\n${source}`);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
			throw new Error(gl.getShaderInfoLog(shader));
		}
		gl.attachShader(made, shader);
	}
	gl.linkProgram(made);
	const at = {};
	for (let index = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS) - 1; index >= 0; index -= 1) {
		const name = gl.getActiveUniform(made, index).name.replace("[0]", "");
		at[name] = gl.getUniformLocation(made, name);
	}
	return { at, made };
}

export const covering = "const vec2 corners[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3)); void main() { gl_Position = vec4(corners[gl_VertexID], 0, 1); }";

// Art is drawn in its own units and cropped the way object-fit: cover crops the still picture, so the two line up.
export function cover(width, height, [designWidth, designHeight], [anchorX, anchorY] = [0.5, 0.5]) {
	const scale = Math.max(width / designWidth, height / designHeight);
	return { scale, x: (width - designWidth * scale) * anchorX, y: (height - designHeight * scale) * anchorY };
}

const settle = (value) => value * value * (3 - 2 * value);

export function stage(holder, art, { anchor, mode = globalThis.gallery?.mode ?? "dark", ratio = 1.5, reduced = globalThis.gallery?.reduced, over = holder } = {}) {
	if (!holder || reduced || !matchMedia("(hover: hover) and (min-width: 50rem)").matches) {
		return;
	}
	let canvas, gl, scene, frame, last, timer, freeing;
	let visible = true;
	let inside = false;
	const state = { heat: 0, influence: 0, mode, x: 0, y: 0 };
	let amount = 0;
	const target = { x: 0, y: 0 };
	const speed = { x: 0, y: 0 };

	function free() {
		if (art.plain) {
			return;
		}
		cancelAnimationFrame(frame);
		frame = undefined;
		canvas?.remove();
		gl?.getExtension?.("WEBGL_lose_context")?.loseContext();
		canvas = gl = scene = undefined;
		amount = 0;
		speed.x = speed.y = 0;
	}

	function size() {
		const box = holder.getBoundingClientRect();
		const density = Math.min(devicePixelRatio, ratio);
		canvas.width = Math.round(box.width * density);
		canvas.height = Math.round(box.height * density);
		const fit = cover(box.width, box.height, art.size, anchor);
		Object.assign(state, { density, fit, height: canvas.height, width: canvas.width });
	}

	function start() {
		if (gl) {
			return true;
		}
		// Art made of elements instead of a canvas.
		if (art.plain) {
			gl = {};
			scene = art.make(holder);
			return true;
		}
		canvas = document.createElement("canvas");
		canvas.setAttribute("aria-hidden", "true");
		canvas.style.opacity = "0";
		gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
		if (!gl) {
			canvas = undefined;
			return false;
		}
		size();
		scene = art.make(gl, state);
		if (!scene) {
			free();
			return false;
		}
		canvas.addEventListener("webglcontextlost", free, { once: true });
		holder.append(canvas);
		scene.draw(state);
		canvas.style.transition = "opacity 500ms linear";
		requestAnimationFrame(() => {
			if (canvas) {
				canvas.style.opacity = "1";
			}
		});
		return true;
	}

	function step(now) {
		frame = undefined;
		if (!gl || !visible || document.hidden) {
			last = undefined;
			return;
		}
		const time = Math.min((now - (last ?? now - 16)) / 1000, 0.05);
		last = now;
		amount = Math.max(0, Math.min(1, amount + ((inside ? 1 : -1) * time) / EASE));
		state.influence = settle(amount);
		// A slow spring that never overshoots, so a jump across the window becomes a calm walk.
		const pull = art.pull ?? 2.2;
		let moving = 0;
		for (const axis of ["x", "y"]) {
			const force = pull * pull * (target[axis] - state[axis]) - 2 * pull * speed[axis];
			speed[axis] += force * time;
			state[axis] += speed[axis] * time;
			moving += Math.abs(speed[axis]) + Math.abs(target[axis] - state[axis]);
		}
		const busy = scene.step?.(state, time) ?? false;
		scene.draw(state);
		if (busy || (inside ? amount < 1 || moving > 0.4 : amount > 0)) {
			frame = requestAnimationFrame(step);
		} else {
			last = undefined;
		}
	}
	const run = () => (frame ??= requestAnimationFrame(step));

	over.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch") {
			return;
		}
		const box = holder.getBoundingClientRect();
		const fit = state.fit ?? cover(box.width, box.height, art.size, anchor);
		target.x = (event.clientX - box.x - fit.x) / fit.scale;
		target.y = (event.clientY - box.y - fit.y) / fit.scale;
		if (inside) {
			run();
			return;
		}
		if (timer) {
			return;
		}
		timer = setTimeout(() => {
			timer = undefined;
			if (!start()) {
				return;
			}
			inside = true;
			if (amount === 0) {
				state.x = target.x;
				state.y = target.y;
				speed.x = speed.y = 0;
				scene.enter?.(state);
			}
			run();
		}, WAIT);
	});
	over.addEventListener("pointerleave", () => {
		clearTimeout(timer);
		timer = undefined;
		inside = false;
		if (gl) {
			run();
		}
	});
	new ResizeObserver(() => {
		if (canvas) {
			size();
			scene.resize?.(state);
			scene.draw(state);
		}
	}).observe(holder);
	new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		clearTimeout(freeing);
		if (!visible) {
			inside = false;
			freeing = setTimeout(free, 4000);
		} else if (gl) {
			run();
		}
	}).observe(holder);
}

// For drawing the still pictures.
export function still(canvas, art, state) {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
	const [width, height] = art.size;
	const full = { density: 1, fit: { scale: canvas.width / width, x: 0, y: 0 }, height: canvas.height, influence: 0, width: canvas.width, x: 0, y: 0, ...state };
	const scene = art.make(gl, full);
	scene.draw(full);
	gl.finish();
}

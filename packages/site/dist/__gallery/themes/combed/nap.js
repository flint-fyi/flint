// A field of short strokes in a messy nap. The pointer combs them straight, and they slowly ruffle again.
const { mode, reduced } = globalThis.gallery;
const RATIO = Math.min(1.5, devicePixelRatio);
const TURN = Math.PI * 2;
// Where the light comes from. Strokes that point toward it are bright, so combed ones shine like mown grass.
const LIGHT = -0.65;
const PALETTES = {
	dark: [
		["#1d4a4b", "#28686a", "#3f9390", "#7cc9be"],
		["#3a4d25", "#556f33", "#839d4c", "#becd8b"],
		["#7c2f33", "#a8433f", "#d4604f", "#f09a80"],
	],
	light: [
		["#0c4a50", "#1b6e72", "#469793", "#94c4bc"],
		["#3f5a1f", "#62802f", "#8fa851", "#bcc98c"],
		["#8e2a30", "#b93f3b", "#d65f4c", "#eb9a82"],
	],
};
const palette = PALETTES[mode];

export function seeded(seed) {
	let state = seed;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 4294967296;
	};
}

function noise(seed) {
	const next = seeded(seed);
	const grid = Float32Array.from({ length: 1024 }, next);
	const at = (x, y) => grid[((x & 31) + (y & 31) * 32) & 1023];
	return (unturnedX, unturnedY) => {
		// Turned and bent a little, so the squares it's made of don't show.
		const x = unturnedX * 0.86 - unturnedY * 0.5 + Math.sin(unturnedY * 1.7) * 0.35;
		const y = unturnedX * 0.5 + unturnedY * 0.86 + Math.sin(unturnedX * 1.3) * 0.35;
		const column = Math.floor(x);
		const row = Math.floor(y);
		const right = x - column;
		const down = y - row;
		const ease = (value) => value * value * (3 - 2 * value);
		const above = at(column, row) + (at(column + 1, row) - at(column, row)) * ease(right);
		const below = at(column, row + 1) + (at(column + 1, row + 1) - at(column, row + 1)) * ease(right);
		return above + (below - above) * ease(down);
	};
}

export const smooth = (from, to, value) => {
	const share = Math.max(0, Math.min(1, (value - from) / (to - from)));
	return share * share * (3 - 2 * share);
};
const shortest = (angle) => angle - TURN * Math.round(angle / TURN);

const fields = new Set();
let pointer;
let running = false;
let last = 0;

const visible = new IntersectionObserver((entries) => {
	for (const { isIntersecting, target } of entries) {
		target.nap.visible = isIntersecting;
	}
});

/**
 * density(x, y) says how likely a stroke is there, and mess(x, y) how untidy it is, both from 0 to 1.
 * paint(x, y) can choose a stroke's color, direction and size.
 */
export function addNap(canvas, { density, dim = 0, length = 20, mess = () => 1, paint, seed = 32, spacing = 9, straight = -0.18, weight = 2.5 }) {
	const width = canvas.clientWidth;
	const height = canvas.clientHeight;
	canvas.width = Math.round(width * RATIO);
	canvas.height = Math.round(height * RATIO);
	const pen = canvas.getContext("2d");
	pen.lineCap = "round";
	const random = seeded(seed);
	const swirl = noise(seed + 1);
	const hues = noise(seed + 2);
	const strokes = [];
	for (let row = -1; row * spacing < height + spacing; row += 1) {
		for (let column = -1; column * spacing < width + spacing; column += 1) {
			const x = (column + random()) * spacing;
			const y = (row + random()) * spacing;
			const chance = density(x, y);
			const [draw, jitter, tone, slow, reach] = [random(), random(), random(), random(), random()];
			if (draw > chance) {
				continue;
			}
			const special = paint?.(x, y);
			const untidy = special?.mess ?? mess(x, y);
			const tangle = (swirl(x / 58, y / 58) - 0.5) * 8 + (jitter - 0.5) * 1.5;
			const base = shortest((special?.angle ?? straight) + tangle * untidy + (jitter - 0.5) * 0.12);
			strokes.push({
				angle: base,
				base,
				hold: 0,
				hue: special?.hue ?? (hues(x / 130, y / 130) + (tone - 0.5) * 0.5 > 0.55 ? 1 : 0),
				length: (special?.length ?? length) * (0.65 + reach * 0.6) * (0.6 + 0.4 * chance),
				loosen: 0,
				slow: 0.55 + slow * 0.9,
				stirred: false,
				tone: (tone - 0.5) * 0.9 - dim,
				x,
				y,
			});
		}
	}

	const nap = { canvas, visible: true };
	const paths = palette.map((shades) => shades.map(() => []));
	const draw = () => {
		pen.setTransform(RATIO, 0, 0, RATIO, 0, 0);
		pen.clearRect(0, 0, width, height);
		pen.lineWidth = weight;
		for (const stroke of strokes) {
			const shine = (Math.cos(stroke.angle - LIGHT) + 1) * 1.7 + stroke.tone;
			paths[stroke.hue][Math.max(0, Math.min(3, Math.floor(shine)))].push(stroke);
		}
		for (const [hue, shades] of paths.entries()) {
			for (const [shade, group] of shades.entries()) {
				if (group.length === 0) {
					continue;
				}
				pen.strokeStyle = palette[hue][shade];
				pen.beginPath();
				for (const { angle, length: reach, x, y } of group) {
					const acrossX = (Math.cos(angle) * reach) / 2;
					const acrossY = (Math.sin(angle) * reach) / 2;
					pen.moveTo(x - acrossX, y - acrossY);
					pen.lineTo(x + acrossX, y + acrossY);
				}
				pen.stroke();
				group.length = 0;
			}
		}
	};
	draw();

	// Returns whether anything is still moving.
	nap.step = (comb, elapsed) => {
		let moving = false;
		let turned = false;
		for (const stroke of strokes) {
			if (comb) {
				const x = stroke.x - comb.x;
				const y = stroke.y - comb.y;
				const near = 1 - (x * x + y * y) / (comb.radius * comb.radius);
				if (near > 0 && comb.still > 7) {
					continue;
				}
				if (near > 0) {
					const pull = near * comb.strength;
					const turn = shortest(comb.angle + (stroke.slow - 1) * 0.16 - stroke.angle) * (1 - Math.exp(-elapsed * 4 * pull));
					stroke.angle += turn;
					turned ||= Math.abs(turn) > 0.0004;
					stroke.hold = Math.max(stroke.hold, 2.2 * pull + stroke.slow * 1.6);
					stroke.loosen = 0;
					stroke.stirred = true;
					continue;
				}
			}
			if (!stroke.stirred) {
				continue;
			}
			moving = true;
			if (stroke.hold > 0) {
				stroke.hold -= elapsed;
				continue;
			}
			stroke.loosen = Math.min(1, stroke.loosen + elapsed / 2.5);
			const turn = shortest(stroke.base - stroke.angle);
			turned = true;
			stroke.angle += turn * (1 - Math.exp(-elapsed * 0.75 * stroke.slow * stroke.loosen));
			if (Math.abs(turn) < 0.012) {
				stroke.angle = stroke.base;
				stroke.stirred = false;
			}
		}
		if (turned) {
			draw();
		}
		return moving || turned;
	};
	canvas.nap = nap;
	fields.add(nap);
	visible.observe(canvas);
	return () => {
		visible.unobserve(canvas);
		fields.delete(nap);
	};
}

function frame(now) {
	const elapsed = Math.max(0, Math.min(0.05, (now - last) / 1000));
	last = now;
	let moving = false;
	let touched = false;
	for (const nap of fields) {
		if (!nap.visible) {
			continue;
		}
		let comb;
		if (pointer) {
			const bounds = nap.canvas.getBoundingClientRect();
			const x = pointer.x - bounds.left;
			const y = pointer.y - bounds.top;
			if (x > -10 && y > -10 && x < bounds.width + 10 && y < bounds.height + 10) {
				comb = nap.comb ??= { angle: -0.18, strength: 0, still: 0, time: 0, x, y };
				comb.time += comb.still > 7 ? 0 : elapsed;
				comb.strength = 1 - Math.exp(-Math.max(0, comb.time - 0.24) / 1.1);
				comb.radius = 42 + 72 * (1 - Math.exp(-comb.time / 3.5));
				// The comb is dragged along behind the pointer, never faster than a hand would.
				const share = 1 - Math.exp(-elapsed * 9);
				let moveX = (x - comb.x) * share;
				let moveY = (y - comb.y) * share;
				const distance = Math.hypot(moveX, moveY);
				const most = 900 * elapsed;
				if (distance > most) {
					moveX *= most / distance;
					moveY *= most / distance;
				}
				// Once a resting pointer has combed everything it can reach, there's nothing left to draw.
				comb.still = distance > 0.02 ? 0 : comb.still + elapsed;
				touched ||= comb.still < 7;
				comb.x += moveX;
				comb.y += moveY;
				if (distance > 0.4) {
					comb.angle += shortest(Math.atan2(moveY, moveX) - comb.angle) * (1 - Math.exp(-elapsed * 7));
				}
			} else {
				nap.comb = undefined;
			}
		} else {
			nap.comb = undefined;
		}
		moving = nap.step(comb, elapsed) || moving;
	}
	running = !document.hidden && (moving || touched);
	if (running) {
		requestAnimationFrame(frame);
	}
}

if (!reduced && matchMedia("(hover: hover)").matches) {
	const wake = () => {
		if (!running) {
			running = true;
			last = performance.now();
			requestAnimationFrame(frame);
		}
	};
	document.addEventListener("pointermove", (event) => {
		pointer = { x: event.clientX, y: event.clientY };
		wake();
	}, { passive: true });
	document.documentElement.addEventListener("pointerleave", () => {
		pointer = undefined;
		wake();
	});
	document.addEventListener("visibilitychange", wake);
}

/*
Lines between things, on one canvas. They hang still until a pointer stays near them, then lean toward it,
more the longer it stays. The canvas only redraws while something is changing.

Each edge is { from, to, bend, color, width, alpha?, label?, square? }: two points, and the point its curve is pulled to.
*/
const smooth = (value) => value * value * (3 - 2 * value);
const toward = (value, target, step) => (value < target ? Math.min(target, value + step) : Math.max(target, value - step));

export function strands({ canvas, font = "600 13px sans-serif", host = canvas.parentElement, lean = 0.4, measure, paper = "#fff", reach = 200, reduced = false }) {
	const context = canvas.getContext("2d");
	let edges = [];
	let width = 0;
	let height = 0;
	let visible = true;
	let frame = 0;
	let previous = 0;
	let origin;
	// How much the pointer counts, from 0 to 1, and where the lines think it is.
	let presence = 0;
	let near = false;
	let waiting = 0;
	const pointer = { x: 0, y: 0 };
	const felt = { x: 0, y: 0 };
	let focused;
	let quiet = 0;

	const draw = () => {
		context.clearRect(0, 0, width, height);
		context.lineCap = "round";
		const pull = smooth(presence) * lean;
		const labels = [];
		for (const edge of edges) {
			const strength = smooth(edge.strength);
			const alpha = edge.alpha + (1 - edge.alpha) * strength;
			context.globalAlpha = alpha * (1 - 0.72 * smooth(quiet) * (1 - strength));
			context.strokeStyle = edge.color;
			context.lineWidth = edge.width + strength * 0.8;
			let [x, y] = edge.bend;
			if (pull > 0) {
				const middleX = (edge.from[0] + edge.to[0] + 2 * x) / 4;
				const middleY = (edge.from[1] + edge.to[1] + 2 * y) / 4;
				const [dx, dy] = [felt.x - middleX, felt.y - middleY];
				const fall = Math.exp(-(dx * dx + dy * dy) / (reach * reach)) * pull;
				x += dx * fall * 2;
				y += dy * fall * 2;
			}
			context.beginPath();
			context.moveTo(...edge.from);
			context.quadraticCurveTo(x, y, ...edge.to);
			context.stroke();
			if (edge.label && strength > 0.01) {
				const part = edge.labelAt ?? 0.5;
				const rest = 1 - part;
				labels.push([edge, strength, rest * rest * edge.from[0] + 2 * rest * part * x + part * part * edge.to[0], rest * rest * edge.from[1] + 2 * rest * part * y + part * part * edge.to[1]]);
			}
		}
		context.font = font;
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.lineJoin = "round";
		for (const [edge, strength, x, y] of labels) {
			context.globalAlpha = strength;
			context.strokeStyle = paper;
			context.lineWidth = 7;
			context.strokeText(edge.label, x, y);
			context.fillStyle = edge.color;
			context.fillText(edge.label, x, y);
		}
		context.globalAlpha = 1;
	};

	const step = (now) => {
		frame = 0;
		const elapsed = Math.min(64, now - (previous || now - 16));
		previous = now;
		presence = toward(presence, near ? 1 : 0, elapsed / 1400);
		quiet = toward(quiet, focused ? 1 : 0, elapsed / 1000);
		// The lines follow at their own pace, so a jump across the page is a slow drift here.
		const follow = 1 - Math.exp(-elapsed / 420);
		const [dx, dy] = [pointer.x - felt.x, pointer.y - felt.y];
		felt.x += dx * follow;
		felt.y += dy * follow;
		let moving = (presence > 0 && Math.hypot(dx, dy) > 0.15) || presence !== (near ? 1 : 0) || quiet !== (focused ? 1 : 0);
		for (const edge of edges) {
			const target = focused?.has(edge.id) ? 1 : 0;
			edge.strength = toward(edge.strength, target, elapsed / 1000);
			moving ||= edge.strength !== target;
		}
		draw();
		if (moving) {
			wake();
		} else {
			previous = 0;
		}
	};
	const wake = () => {
		if (!frame && visible && !document.hidden) {
			frame = requestAnimationFrame(step);
		}
	};

	const refresh = () => {
		const box = canvas.getBoundingClientRect();
		const kept = new Map(edges.map((edge) => [edge.id, edge.strength]));
		origin = undefined;
		({ height, width } = box);
		const ratio = Math.min(1.5, devicePixelRatio);
		edges = (width > 0 ? measure(box) : []).map((edge, index) => {
			const id = edge.id ?? index;
			return { alpha: 0.45, ...edge, id, strength: kept.get(id) ?? 0 };
		});
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		draw();
	};

	const setFocus = (ids) => {
		focused = ids?.size ? ids : undefined;
		if (reduced) {
			quiet = focused ? 1 : 0;
			for (const edge of edges) {
				edge.strength = focused?.has(edge.id) ? 1 : 0;
			}
			draw();
			return;
		}
		wake();
	};

	refresh();
	new ResizeObserver(refresh).observe(canvas);
	if (!reduced) {
		const locate = ({ clientX, clientY }) => {
			origin ??= (({ left, top }) => ({ x: left + scrollX, y: top + scrollY }))(canvas.getBoundingClientRect());
			pointer.x = clientX + scrollX - origin.x;
			pointer.y = clientY + scrollY - origin.y;
		};
		// Anything that scrolls by itself moves the canvas without the page scrolling.
		addEventListener("scroll", () => (origin = undefined), { capture: true, passive: true });
		host.addEventListener("pointermove", (event) => {
			if (event.pointerType !== "mouse") {
				return;
			}
			locate(event);
			if (!near && !waiting) {
				waiting = setTimeout(() => {
					waiting = 0;
					near = true;
					if (presence === 0) {
						[felt.x, felt.y] = [pointer.x, pointer.y];
					}
					wake();
				}, 250);
			}
			if (near) {
				wake();
			}
		}, { passive: true });
		host.addEventListener("pointerleave", () => {
			clearTimeout(waiting);
			waiting = 0;
			near = false;
			wake();
		});
		new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			wake();
		}).observe(canvas);
		document.addEventListener("visibilitychange", wake);
	}
	return { focus: setFocus, refresh };
}

/* Calls on() once the pointer, or the keyboard, has stayed on a match for a moment, and off() when it's gone. */
export function staying({ delay = 250, host, off, on, selector }) {
	let current;
	let timer;
	const change = (target) => {
		if (target === current) {
			return;
		}
		clearTimeout(timer);
		current = target;
		timer = setTimeout(() => (target ? on(target) : off()), target ? delay : 120);
	};
	host.addEventListener("pointerover", ({ pointerType, target }) => pointerType === "mouse" && change(target.closest(selector) ?? undefined));
	host.addEventListener("pointerleave", () => change(undefined));
	host.addEventListener("focusin", ({ target }) => target.matches(":focus-visible") && change(target.closest(selector) ?? undefined));
	host.addEventListener("focusout", ({ relatedTarget }) => !host.contains(relatedTarget) && change(undefined));
}

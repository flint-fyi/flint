// A lens over a wall of tiny names. The wall is ordinary text that never changes. The lens is one small canvas that
// redraws the names around the pointer, bigger in the middle and squeezed at the rim, so nothing is laid out while it moves.
const reduced = () => globalThis.gallery?.reduced;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// How far from the middle of the lens something is drawn, for how far from the middle it is in the wall.
// The first `core` pixels are magnified evenly, and then less and less, so that `source` pixels end up `target` pixels away.
function side(magnify, core, source, target) {
	const middle = Math.min(core, (source * 0.5), (target * 0.6) / magnify);
	const length = source - middle;
	const ratio = (target - magnify * middle) / length;
	const power = Math.max(1.5, (magnify - ratio) / Math.max(0.05, ratio - 0.25));
	const end = ((ratio - magnify / (power + 1)) * (power + 1)) / power;
	return (distance) => {
		if (distance <= middle) {
			return magnify * distance;
		}
		const part = Math.min(1, (distance - middle) / length);
		return magnify * middle + length * (end * part + ((magnify - end) / (power + 1)) * (1 - (1 - part) ** (power + 1)));
	};
}

/**
 * @param wall the box that clips the names, which has to be positioned
 * @param names the element with a child for each name
 * @param options.items what each child is: { id, name, done, plugin, href }, with a label for a plugin
 * @param options.captionIn where the description goes, if that isn't on the wall: it then hangs under the wall instead
 * @param options.rest the index the lens stays on while nobody is pointing, or a function that finds it
 * @param options.lower how much lower than its name the lens rests, as a share of its own height
 */
export function lens(wall, names, { about, align, captionIn, items, lower = () => 0, radius, reading, rest }) {
	const keys = wall.querySelector('[role="listbox"]');
	const link = Object.assign(document.createElement("a"), { className: "w-lens", tabIndex: -1 });
	const canvas = document.createElement("canvas");
	const caption = Object.assign(document.createElement("p"), { className: "w-caption" });
	link.setAttribute("aria-hidden", "true");
	caption.setAttribute("aria-hidden", "true");
	link.draggable = false;
	link.append(canvas);
	wall.append(link);
	(captionIn ?? wall).append(caption);
	const context = canvas.getContext("2d");
	const ratio = Math.min(2, devicePixelRatio || 1);

	let rows = [];
	let places = [];
	let sizes;
	let colors;
	let font;
	let frame;
	let last;
	let active = -1;
	let asked = -1;
	let told = -1;
	let teller;
	let parked = true;
	let above = false;
	const now = { strength: 0, x: 0, y: 0, fromX: 0, fromY: 0 };
	const goal = { strength: 0, x: 0, y: 0, fromX: 0, fromY: 0 };
	const offset = { x: 0, y: 0 };
	let pointer;

	// Everything is measured once here, before anything is drawn.
	function measure() {
		const box = wall.getBoundingClientRect();
		const style = getComputedStyle(names);
		const own = getComputedStyle(wall);
		const lineHeight = Number.parseFloat(style.lineHeight);
		const size = Number.parseFloat(style.fontSize);
		const rects = [...names.children].map((child) => child.getBoundingClientRect());
		font = (weight) => `${weight} ${size}px ${style.fontFamily}`;
		colors = Object.fromEntries(["ink", "faint", "glass", "slab", "hot"].map((name) => [name, own.getPropertyValue(`--w-${name}`).trim()]));
		context.font = font(600);
		const metrics = context.measureText("x");
		const ascent = metrics.fontBoundingBoxAscent;
		const content = ascent + metrics.fontBoundingBoxDescent;
		rows = [];
		places = rects.map((rect, index) => {
			const middle = rect.top - box.top + rect.height / 2;
			let row = rows.at(-1);
			if (!row || Math.abs(row.middle - middle) > lineHeight / 2) {
				row = { items: [], middle };
				rows.push(row);
			}
			const place = { from: rect.left - box.left, index, row: rows.length - 1, to: rect.right - box.left };
			row.items.push(place);
			return place;
		});
		for (const row of rows) {
			row.top = row.middle - lineHeight / 2;
			row.baseline = row.middle - content / 2 + ascent;
		}
		const [across, down] = radius({ height: box.height, size, width: box.width });
		sizes = { across, down, height: box.height, left: box.left + scrollX, lineHeight, magnify: reading / size, top: box.top + scrollY, width: box.width };
		canvas.width = Math.round(across * 2 * ratio);
		canvas.height = Math.round(down * 2 * ratio);
		canvas.style.width = `${across * 2}px`;
		canvas.style.height = `${down * 2}px`;
	}

	const center = (index) => {
		const { from, row, to } = places[index];
		return { x: (from + to) / 2, y: rows[row].middle };
	};
	// The middle of the lens keeps away from the wall's edges, so that names there aren't cut off when they swell.
	const inside = ({ x, y }, room = 135) => {
		const margin = Math.min(room, sizes.width / 2);
		return { x: clamp(x, margin, sizes.width - margin), y: clamp(y, 22, sizes.height - 22) };
	};

	function find(x, y) {
		const row = rows[clamp(Math.floor((y - rows[0].top) / ((rows.at(-1).top - rows[0].top) / Math.max(1, rows.length - 1) || 1)), 0, rows.length - 1)];
		let best;
		let closest = Infinity;
		for (const { from, index, to } of row.items) {
			const distance = Math.max(from - x, x - to, 0);
			if (distance < closest) {
				[best, closest] = [index, distance];
			}
		}
		return best ?? active;
	}

	function draw() {
		const { across, down, lineHeight, magnify } = sizes;
		const { strength } = now;
		const left = Math.round(now.x - across);
		const top = Math.round(now.y - down);
		const middle = { x: now.x - left, y: now.y - top };
		const most = 1 + (magnify - 1) * strength;
		link.style.transform = `translate(${left}px, ${top}px)`;
		link.style.opacity = Math.min(1, strength * 2.5);
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.globalCompositeOperation = "source-over";
		context.fillStyle = colors.slab;
		context.fillRect(0, 0, across * 2, down * 2);

		// The glass is clearest in the middle.
		context.setTransform(ratio * across, 0, 0, ratio * down, ratio * middle.x, ratio * middle.y);
		const light = context.createRadialGradient(0, 0, 0, 0, 0, 1);
		light.addColorStop(0, colors.glass);
		light.addColorStop(0.35, colors.glass);
		light.addColorStop(0.9, colors.slab);
		context.globalAlpha = strength;
		context.fillStyle = light;
		context.fillRect(-1.2, -1.2, 2.4, 2.4);
		context.globalAlpha = 1;

		const awayY = (now.y - now.fromY) * strength;
		const awayX = (now.x - now.fromX) * strength;
		const up = side(most, lineHeight * 0.6, down - awayY, down);
		const under = side(most, lineHeight * 0.6, down + awayY, down);
		const focusY = now.y - awayY;
		const mapY = (y) => (y < focusY ? now.y - up(focusY - y) : now.y + under(y - focusY));
		const next = find(now.x - awayX, focusY);
		const layers = [[], [], [], []];
		for (const row of rows) {
			const bottom = row.top + lineHeight;
			if (bottom <= now.y - down || row.top >= now.y + down) {
				continue;
			}
			const y0 = mapY(row.top);
			const y1 = mapY(bottom);
			const height = (y1 - y0) / lineHeight;
			const from = clamp(((y0 + y1) / 2 - now.y) / down, -1, 1);
			const share = Math.sqrt(1 - from * from);
			const reach = across * share;
			if (reach < 12 || height < 0.12) {
				continue;
			}
			const own = 1 + (most - 1) * share ** 3;
			const shift = clamp(awayX * share, -reach * 0.7, reach * 0.7);
			const focusX = now.x - shift;
			const back = side(own, 40, reach - shift, reach);
			const ahead = side(own, 40, reach + shift, reach);
			const mapX = (x) => {
				const distance = x - focusX;
				return x <= now.x - reach || x >= now.x + reach ? x : distance < 0 ? now.x - back(-distance) : now.x + ahead(distance);
			};
			const baseline = y0 + (row.baseline - row.top) * height;
			for (const { from: start, index, to } of row.items) {
				if (to < now.x - reach || start > now.x + reach) {
					continue;
				}
				const x0 = mapX(start);
				const item = items[index];
				layers[index === next ? 3 : item.label ? 2 : item.done].push([names.children[index].firstChild.data, (mapX(to) - x0) / (to - start), height, x0, baseline, to - start]);
			}
		}
		for (const [layer, list] of layers.entries()) {
			context.font = font([450, 600, 800, 800][layer]);
			context.fillStyle = [colors.faint, colors.ink, colors.ink, colors.hot][layer];
			for (const [text, wide, high, x, y, natural] of list) {
				const fit = layer === 3 ? Math.min(1, natural / context.measureText(text).width) : 1;
				context.setTransform(ratio * wide * fit, 0, 0, ratio * high, ratio * (x - left), ratio * (y - top));
				context.fillText(text, 0, 0);
			}
		}

		context.setTransform(ratio * across, 0, 0, ratio * down, ratio * middle.x, ratio * middle.y);
		context.globalCompositeOperation = "destination-in";
		const rim = context.createRadialGradient(0, 0, 0, 0, 0, 1);
		rim.addColorStop(0.95, "#000");
		rim.addColorStop(0.995, "#0000");
		context.fillStyle = rim;
		context.fillRect(-1.2, -1.2, 2.4, 2.4);

		if (next !== active) {
			active = next;
			const item = items[active];
			if (item?.href) {
				link.href = item.href;
			} else {
				link.removeAttribute("href");
			}
		}
		place();
	}

	// The caption hangs under the names that are big enough to read, or over them near the bottom of the wall.
	function place() {
		const { height, magnify, width, lineHeight } = sizes;
		const gap = Math.min(magnify * lineHeight * 3.1, sizes.down * 0.72);
		const bottom = captionIn && height - now.y;
		const tall = caption.tall ?? 42;
		// While nobody's pointing, it covers the lens's rim instead of going over whatever is above the lens.
		above = !captionIn && !parked && now.y + gap + tall + (above ? 40 : 6) > height && now.y > gap + tall;
		const under = parked ? Math.min(gap, height - now.y - tall - 6) : gap;
		const half = caption.wide ?? 176;
		const x = clamp(now.x, half + 12, width - half - 12);
		caption.style.transform = `translate(${Math.round(x)}px, ${Math.round(now.y + (above ? -gap : (bottom ?? under)))}px) translate(-50%, ${above ? -100 : 0}%)`;
		caption.toggleAttribute("data-shown", active === told && now.strength > 0.6 && !(parked && captionIn));
	}

	// Waits until the lens stays on a name, so that nothing flickers while it's passing over others.
	function tell() {
		if (active === asked || !items[active]) {
			return;
		}
		clearTimeout(teller);
		asked = active;
		teller = setTimeout(async () => {
			const index = active;
			const item = items[index];
			const texts = await about();
			if (index !== active) {
				return;
			}
			told = index;
			const text = texts[item.id];
			const status = document.createElement("span");
			status.textContent = item.label ?? (item.done ? item.plugin : `${item.plugin}, not implemented yet`);
			caption.replaceChildren(...(text ? [...text.split("`").map((part, at) => (at % 2 ? Object.assign(document.createElement("code"), { textContent: part }) : part)), " "] : []), status);
			caption.tall = caption.offsetHeight;
			place();
		}, 110);
	}

	// Screen readers get the wall as a list with only its current name in it.
	async function announce(index) {
		const item = items[index];
		const text = (await about())[item.id] ?? "";
		const option = Object.assign(document.createElement("div"), { id: `w-option-${index}`, textContent: `${item.name}, ${item.label ?? item.plugin}. ${item.done ? text : "Not implemented yet."}` });
		option.setAttribute("role", "option");
		option.setAttribute("aria-selected", "true");
		option.setAttribute("aria-posinset", index + 1);
		option.setAttribute("aria-setsize", items.length);
		keys.replaceChildren(option);
		keys.setAttribute("aria-activedescendant", option.id);
	}

	function step(time) {
		frame = undefined;
		const passed = Math.min(50, time - (last ?? time - 16));
		last = time;
		const gap = Math.hypot(goal.x - now.x, goal.y - now.y);
		// A long way to go flattens the lens, so it doesn't whip past everything between.
		const strength = goal.strength * clamp(1 - (gap - 120) / 260, 0.08, 1);
		const ease = (key, to, pace) => {
			const by = reduced() ? 1 : 1 - Math.exp(-passed / pace);
			now[key] += (to - now[key]) * by;
		};
		ease("strength", strength, strength > now.strength ? 170 : 110);
		for (const key of ["x", "y", "fromX", "fromY"]) {
			ease(key, goal[key], (pointer ? 55 : 130) + Math.min(gap, 500) * 0.25);
		}
		const moving = ["x", "y", "fromX", "fromY"].some((key) => Math.abs(goal[key] - now[key]) > 0.3) || Math.abs(goal.strength - now.strength) > 0.004;
		if (!moving) {
			Object.assign(now, goal);
			last = undefined;
		}
		draw();
		tell();
		if (moving) {
			frame = requestAnimationFrame(step);
		}
	}
	const start = () => {
		frame ??= requestAnimationFrame(step);
	};

	function focusOn(index, { instantly = false, by = 0 } = {}) {
		const middle = center(index);
		const { from, to } = places[index];
		const { x, y } = inside(middle, Math.max(110, ((to - from) / 2) * sizes.magnify + 12));
		Object.assign(goal, { fromX: middle.x, fromY: middle.y, strength: 1, x, y: y + by * sizes.down });
		offset.x = offset.y = 0;
		if (instantly) {
			Object.assign(now, goal);
		}
		start();
	}
	const park = (options) => {
		parked = true;
		pointer = undefined;
		const index = typeof rest === "function" ? rest({ center, places, sizes }) : rest;
		if (index === undefined) {
			goal.strength = 0;
			start();
		} else {
			focusOn(index, { ...options, by: lower() });
		}
	};

	// Inside the lens you point at what you see: a small move goes to the name drawn there, not the one hidden under it.
	function follow(event) {
		const at = { x: event.pageX - sizes.left, y: event.pageY - sizes.top };
		const slower = 1 - 1 / sizes.magnify;
		if (pointer) {
			offset.x = clamp(offset.x + (at.x - pointer.x) * slower, -sizes.across * 0.3, sizes.across * 0.3);
			offset.y = clamp(offset.y + (at.y - pointer.y) * slower, -sizes.down * 0.3, sizes.down * 0.3);
		} else {
			offset.x = offset.y = 0;
		}
		pointer = at;
		parked = false;
		const { x, y } = inside(at);
		Object.assign(goal, { fromX: at.x - offset.x, fromY: at.y - offset.y, strength: 1, x, y });
		start();
	}

	let opened = false;
	wall.addEventListener("pointermove", (event) => {
		if (sizes && (event.pointerType !== "touch" || pointer)) {
			follow(event);
		}
	});
	wall.addEventListener("pointerdown", (event) => {
		opened = false;
		if (!sizes || event.pointerType !== "touch") {
			return;
		}
		// A finger's first tap brings the lens. The next one, on the name in the middle, opens it.
		const at = { x: event.pageX - sizes.left, y: event.pageY - sizes.top };
		opened = Math.abs(at.y - now.y) > 24 || Math.abs(at.x - now.x) > 90 || now.strength < 0.9;
		if (opened) {
			const near = Math.abs(at.x - now.x) < sizes.across * 0.5 && Math.abs(at.y - now.y) < sizes.down * 0.6 && now.strength > 0.9;
			if (near) {
				pointer ??= { x: now.x, y: now.y };
			} else {
				pointer = undefined;
			}
			follow(event);
		}
	});
	wall.addEventListener("click", (event) => {
		if (opened) {
			event.preventDefault();
		}
	});
	wall.addEventListener("pointerleave", (event) => {
		if (event.pointerType !== "touch" && sizes) {
			park();
		}
	});

	wall.addEventListener("keydown", (event) => {
		if (!sizes || event.metaKey || event.ctrlKey || event.altKey) {
			return;
		}
		const along = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		const down = { ArrowDown: 1, ArrowUp: -1 }[event.key];
		if (event.key === "Enter" && items[active]?.href) {
			location.assign(items[active].href);
			return;
		}
		if (!along && !down) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		let next = active;
		if (along) {
			next += along;
		} else {
			const { x } = center(active);
			const row = rows[places[active].row + down];
			next = row && [...row.items].sort((a, b) => Math.abs((a.from + a.to) / 2 - x) - Math.abs((b.from + b.to) / 2 - x))[0]?.index;
			next ??= active;
		}
		if (next in places) {
			parked = false;
			pointer = undefined;
			focusOn(next);
			announce(next);
		}
	});
	keys?.addEventListener("focus", () => announce(active));
	keys?.addEventListener("blur", () => {
		if (!pointer) {
			park();
		}
	});

	let width;
	const settle = () => {
		if (wall.clientWidth !== width) {
			width = wall.clientWidth;
			align?.();
			measure();
			// The one time a size is read back: how wide the caption can get.
			caption.wide = Number.parseFloat(getComputedStyle(caption).maxWidth) / 2;
			park({ instantly: true });
		}
	};
	document.fonts.ready.then(() => {
		settle();
		new ResizeObserver(settle).observe(wall);
	});
}

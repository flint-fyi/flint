// Shared by Squiggle Only and Sentence Diagram: a smooth wave that always fits a whole number of bends, and drawing it in from a point.
const svgNamespace = "http://www.w3.org/2000/svg";

// One quarter of a sine wave as a cubic curve, from its middle line to its peak, both scaled to 1.
const quarter = [0.3261, 0.5123, 0.6381, 1];

export function wavePath({ amplitude, start = 0, wavelength, width }) {
	const bends = Math.max(2, Math.round(width / (wavelength / 2)));
	const step = width / bends / 2;
	const point = (x, y) => `${(start + x).toFixed(2)} ${y.toFixed(2)}`;
	let path = `M${point(0, 0)}`;
	for (let bend = 0; bend < bends; bend += 1) {
		const height = bend % 2 ? amplitude : -amplitude;
		const x = bend * step * 2;
		path += `C${point(x + step * quarter[0], height * quarter[1])} ${point(x + step * quarter[2], height)} ${point(x + step, height)}`;
		path += `C${point(x + step * (2 - quarter[2]), height)} ${point(x + step * (2 - quarter[0]), height * quarter[1])} ${point(x + step * 2, 0)}`;
	}
	return path;
}

export function drawing({ d, height, thickness, width }) {
	const svg = document.createElementNS(svgNamespace, "svg");
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("width", width);
	svg.setAttribute("height", height);
	svg.setAttribute("viewBox", `0 ${-height / 2} ${width} ${height}`);
	const path = document.createElementNS(svgNamespace, "path");
	path.setAttribute("d", d);
	path.setAttribute("stroke-width", thickness);
	svg.append(path);
	return svg;
}

export function squiggle({ amplitude, thickness, wavelength, width }) {
	// Round caps need half the stroke at each end.
	const inset = thickness / 2;
	return drawing({
		d: wavePath({ amplitude, start: inset, wavelength, width: width - thickness }),
		height: amplitude * 2 + thickness * 2,
		thickness,
		width,
	});
}

/*
A window that opens over its content by sliding, so only transforms ever move.
The window goes one way and what's in it goes the other by the same amount, so the drawing itself stays still.
*/
export function curtain(content, side, width) {
	const frame = document.createElement("div");
	const inner = document.createElement("div");
	frame.style.cssText = `position:absolute;overflow:hidden;top:0;height:100%;width:${width}px`;
	inner.style.cssText = "position:absolute;top:0;height:100%;width:100%";
	inner.append(content);
	frame.append(inner);
	const from = side === "left" ? width : -width;
	const slide = (options) => [
		frame.animate({ transform: [`translateX(${from}px)`, "none"] }, options),
		inner.animate({ transform: [`translateX(${-from}px)`, "none"] }, options),
	];
	return { frame, slide };
}

/*
Draws under a link once the pointer has stayed on it, both ways from wherever the pointer is.
Leaving lets it finish fading where it is, instead of snapping away.
*/
export function lingering({ color, delay = 220, duration = (width) => Math.min(2400, 900 + width * 3), exclude, line, selector }) {
	let current;
	const leave = () => {
		if (!current) {
			return;
		}
		const { layer, link, timer } = current;
		link.classList.remove("lingered");
		clearTimeout(timer);
		current = undefined;
		if (layer) {
			const fade = layer.animate({ opacity: [getComputedStyle(layer).opacity, 0] }, { duration: 1000, easing: "ease-in-out", fill: "forwards" });
			fade.finished.then(() => layer.remove());
		}
	};
	const draw = (link, pointer) => {
		const rectangles = [...link.getClientRects()].filter(({ width }) => width > 8);
		const { fontSize } = getComputedStyle(link);
		const size = Number.parseFloat(fontSize);
		const layer = document.createElement("div");
		layer.setAttribute("aria-hidden", "true");
		layer.setAttribute("data-lingering", "");
		layer.style.cssText = `position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:4;color:${color}`;
		const pieces = [];
		// Lines above and below the pointer's own wait for it to reach their edge.
		const own = Math.max(0, rectangles.findIndex(({ bottom, top }) => pointer.y >= top - 2 && pointer.y <= bottom + 2));
		for (const [index, rectangle] of rectangles.entries()) {
			const { height, svg, y } = line({ link, size, width: rectangle.width });
			const row = document.createElement("div");
			row.style.cssText = `overflow-x:clip;position:absolute;left:${rectangle.left + scrollX}px;top:${rectangle.bottom + scrollY + y}px;height:${height}px;width:${rectangle.width}px`;
			const split = index === own ? Math.min(rectangle.width - 1, Math.max(1, pointer.x - rectangle.left)) : index < own ? rectangle.width - 1 : 1;
			for (const side of ["left", "right"]) {
				const width = side === "left" ? split : rectangle.width - split;
				const copy = svg.cloneNode(true);
				copy.style.cssText = `position:absolute;top:0;left:${side === "left" ? 0 : -split}px;overflow:visible`;
				const { frame, slide } = curtain(copy, side, width);
				frame.style.left = side === "left" ? "0" : `${split}px`;
				row.append(frame);
				pieces.push({ slide, wait: Math.abs(index - own), width });
			}
			layer.append(row);
		}
		document.body.append(layer);
		for (const { slide, wait, width } of pieces) {
			slide({ delay: wait * 500, duration: duration(width), easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "backwards" });
		}
		return layer;
	};
	document.addEventListener("pointerover", (event) => {
		const link = event.pointerType === "mouse" && event.target instanceof Element ? event.target.closest(selector) : undefined;
		if (link && link === current?.link) {
			return;
		}
		leave();
		if (!link || link.closest(exclude)) {
			return;
		}
		const started = { link, pointer: { x: event.clientX, y: event.clientY } };
		started.move = (move) => {
			started.pointer = { x: move.clientX, y: move.clientY };
		};
		link.addEventListener("pointermove", started.move);
		started.timer = setTimeout(() => {
			link.removeEventListener("pointermove", started.move);
			started.layer = draw(link, started.pointer);
			link.classList.add("lingered");
		}, delay);
		current = started;
	});
	document.documentElement.addEventListener("pointerleave", leave);
	// The mark is placed for the old layout, so it can't wait to fade.
	addEventListener("resize", () => {
		leave();
		for (const layer of document.querySelectorAll("[data-lingering]")) {
			layer.remove();
		}
	});
}

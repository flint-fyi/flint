import { animate, glide, underlineReports } from "../../kits/optics/kit.mjs";
import "../../kits/optics/popover.js";

const { reduced } = globalThis.gallery;
const root = document.documentElement;

underlineReports();

// The stripes beside the docs. The swelling glides to whichever section is current.
async function addSpine() {
	if (root.hasAttribute("data-has-hero") || document.querySelector('[class*="_playground_"]')) {
		return;
	}
	const { spine } = await import("./spine.js");
	const box = document.createElement("div");
	box.className = "o-spine";
	box.setAttribute("aria-hidden", "true");
	box.innerHTML = `<svg viewBox="0 0 64 1"><path d="${spine}"/></svg>`;
	const contents = document.querySelector(".right-sidebar starlight-toc");
	let waiting = false;
	const place = () => {
		waiting = false;
		const current = contents?.querySelector('a[aria-current="true"]') ?? contents?.querySelector("a");
		let at;
		if (current?.offsetParent) {
			const { bottom, top } = current.getBoundingClientRect();
			at = (top + bottom) / 2;
		} else {
			const most = root.scrollHeight - innerHeight;
			at = 160 + (innerHeight - 320) * (most > 0 ? Math.min(1, scrollY / most) : 0);
		}
		box.style.setProperty("--bulge", `${Math.round(at)}px`);
	};
	const later = () => {
		if (!waiting) {
			waiting = true;
			requestAnimationFrame(place);
		}
	};
	place();
	document.body.append(box);
	if (contents) {
		new MutationObserver(later).observe(contents, { attributeFilter: ["aria-current"], subtree: true });
		document.querySelector(".right-sidebar").addEventListener("scroll", later, { passive: true });
	} else {
		addEventListener("scroll", later, { passive: true });
	}
	addEventListener("resize", later);
}
addSpine();

// The hero's stripes lean with the pointer, and part a little around it for as long as it stays.
function addBending() {
	const field = document.querySelector(".k-hero .o-field");
	if (!field || reduced || !matchMedia("(hover: hover)").matches) {
		return;
	}
	const svg = field.querySelector("svg");
	const top = -2;
	const units = 184;
	const step = 1.5;
	const rows = Math.ceil(units / step) + 1;
	let canvas;
	let context;
	let edges;
	let frame;
	let hovered = false;
	let since = 0;
	const now = { bump: 0, lean: 1, sway: 0, x: 60, y: 80 };
	const target = { ...now };
	const speed = { bump: 0, lean: 0, sway: 0, x: 0, y: 0 };

	// Reads the edges back out of the picture, so there's only one drawing.
	const read = () => {
		edges = svg.querySelector("path").getAttribute("d").split("Z").filter(Boolean).flatMap((stripe) => {
			const points = stripe.slice(1).split("L").map((pair) => pair.split(" ").map(Number));
			const turn = points.findIndex(([, y], index) => index && y === points[index - 1][1]);
			return [points.slice(0, turn), points.slice(turn).reverse()].map((side) => {
				const [[rest]] = side;
				const push = new Float32Array(rows);
				let bent = false;
				for (let row = 0, at = 0; row < rows; row += 1) {
					const y = top + row * step;
					while (at < side.length - 2 && side[at + 1][1] < y) {
						at += 1;
					}
					const [[ax, ay], [bx, by]] = [side[at], side[at + 1]];
					push[row] = ax + ((bx - ax) * (y - ay)) / (by - ay) - rest;
					bent ||= Math.abs(push[row]) > 0.03;
				}
				return { bent, push, rest };
			});
		});
	};
	const measure = () => {
		const box = field.getBoundingClientRect();
		const ratio = Math.min(devicePixelRatio, 1.5);
		frame = { height: box.height, left: Math.round(svg.getBoundingClientRect().left) - Math.round(box.left) + 10 * (box.height / units), ratio, scale: box.height / units, width: box.width };
		canvas.width = Math.round(box.width * ratio);
		canvas.height = Math.round(box.height * ratio);
	};
	const draw = () => {
		const { height, left, ratio, scale, width } = frame;
		context.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * left, -top * ratio * scale);
		context.clearRect(-left / scale, top, width / scale, height / scale);
		context.beginPath();
		const [least, most] = [-left / scale - 12, (width - left) / scale + 12];
		let before;
		for (let at = 0; at < edges.length; at += 1) {
			const edge = edges[at];
			if (edge.rest < least || edge.rest > most) {
				before = undefined;
				continue;
			}
			const near = Math.abs(edge.rest - now.x) < 75;
			const xs = (edge.xs ??= new Float32Array(rows));
			for (let row = 0; row < rows; row += 1) {
				const y = top + row * step;
				let x = edge.rest + edge.push[row] * now.lean + now.sway * Math.sin((y - 92) / 58);
				if (near && now.bump > 0.01) {
					const across = edge.rest - now.x;
					x += now.bump * (across / 24) * Math.exp(-(across ** 2 + (y - now.y) ** 2) / 1152);
				}
				xs[row] = before ? Math.max(x, before[row] + 0.28) : x;
			}
			if (at % 2 && before) {
				context.moveTo(before[0], top);
				for (let row = 1; row < rows; row += 1) {
					context.lineTo(before[row], top + row * step);
				}
				for (let row = rows - 1; row >= 0; row -= 1) {
					context.lineTo(xs[row], top + row * step);
				}
			}
			before = xs;
		}
		context.fillStyle = getComputedStyle(svg).fill;
		context.fill();
	};
	const run = animate((seconds) => {
		if (!edges) {
			return false;
		}
		const waited = hovered ? (performance.now() - since) / 1000 : 0;
		if (hovered && waited < 0.25) {
			return true;
		}
		target.bump = hovered ? 13 * Math.min(1, Math.max(0, (waited - 0.25) / 3)) : 0;
		let moving = false;
		for (const [name, pace, least] of [["bump", 1.3, 0.01], ["lean", 0.9, 0.002], ["sway", 0.9, 0.01], ["x", 1.3, 0.05], ["y", 1.3, 0.05]]) {
			[now[name], speed[name]] = glide(now[name], target[name], speed[name], seconds, pace);
			moving ||= Math.abs(now[name] - target[name]) > least || Math.abs(speed[name]) > least;
		}
		draw();
		return moving || (hovered && waited < 3.5);
	});
	const hero = field.closest(".k-hero");
	const start = () => {
		if (canvas) {
			return;
		}
		read();
		canvas = document.createElement("canvas");
		context = canvas.getContext("2d");
		measure();
		draw();
		field.append(canvas);
		addEventListener("resize", () => {
			measure();
			draw();
		});
	};
	const rest = () => {
		hovered = false;
		target.lean = 1;
		target.sway = 0;
		if (canvas) {
			run();
		}
	};
	hero.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch") {
			return;
		}
		const box = field.getBoundingClientRect();
		const across = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
		const down = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
		const over = event.clientX > box.left + box.width * 0.12;
		if (!over) {
			rest();
			return;
		}
		if (!hovered) {
			hovered = true;
			since = performance.now();
		}
		start();
		if (now.bump < 0.05) {
			// Nothing shows there yet, so it can begin where the pointer is.
			now.x = (event.clientX - box.left - frame.left) / frame.scale;
			now.y = (event.clientY - box.top) / frame.scale + top;
			speed.x = 0;
			speed.y = 0;
		}
		target.x = (event.clientX - box.left - frame.left) / frame.scale;
		target.y = (event.clientY - box.top) / frame.scale + top;
		target.lean = 0.72 + 0.4 * across;
		target.sway = (down - 0.5) * 7;
		run();
	});
	hero.addEventListener("pointerleave", rest);
}
addBending();

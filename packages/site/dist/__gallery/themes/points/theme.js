import { animate, underlineReports } from "../../kits/render/kit.mjs";
import "../../kits/render/popover.js";

const { mode, reduced } = globalThis.gallery;
const root = document.documentElement;

// The header's underline, on every page but the homepage.
function addLine() {
	if (root.hasAttribute("data-has-hero") || !document.querySelector("header.header")) {
		return;
	}
	const canvas = document.createElement("canvas");
	canvas.className = "c-line";
	canvas.setAttribute("aria-hidden", "true");
	document.body.append(canvas);
	const pen = canvas.getContext("2d");
	const style = getComputedStyle(root);
	const [ink, rose] = [mode === "light" ? "#4a1742" : "#e2d2da", style.getPropertyValue("--bad")];
	let points;
	let width;
	let ratio;
	const measure = () => {
		width = canvas.clientWidth;
		ratio = Math.min(devicePixelRatio, 2);
		canvas.width = width * ratio;
		canvas.height = 24 * ratio;
		let value = 7;
		const random = () => (value = (value * 16807) % 2147483647) / 2147483647;
		points = Array.from({ length: Math.round(width * 1.5) }, () => [random() * width, random() + random() + random() - 1.5, random()]);
	};
	const draw = () => {
		const far = root.scrollHeight - innerHeight;
		const here = 90 + (far > 0 ? Math.min(1, scrollY / far) : 0) * (width - 180);
		pen.setTransform(ratio, 0, 0, ratio, 0, 0);
		pen.clearRect(0, 0, width, 24);
		for (const [x, off, random] of points) {
			// Near the place you're at, points come in from both sides and pile up.
			const away = (x - here) / 130;
			const near = far > 0 ? Math.exp(-away * away) : 0;
			const pulled = x - (x - here) * near * 0.45;
			pen.globalAlpha = 0.32 + 0.6 * near;
			pen.fillStyle = near > 0.4 && random < 0.4 ? rose : ink;
			const size = 1 + near * 0.7;
			pen.fillRect(pulled, 12 + off * (0.7 + near * 5.5) - size / 2, size, size);
		}
	};
	let asked = false;
	const ask = () => {
		if (!asked) {
			asked = true;
			requestAnimationFrame(() => {
				asked = false;
				draw();
			});
		}
	};
	measure();
	draw();
	addEventListener("scroll", ask, { passive: true });
	addEventListener("resize", () => {
		measure();
		ask();
	});
}

async function addCloud() {
	const stage = document.querySelector(".c-stage");
	if (!stage) {
		return;
	}
	const { Cloud, rest } = await import("./cloud.js");
	const holder = stage.querySelector(".c-still");
	const mark = stage.querySelector(".c-code .k-squiggle");
	const hero = stage.querySelector(".k-hero");
	const angles = [...rest];
	const spin = { x: 0, y: 0 };
	let ready = 0;
	const push = { reach: 110, strength: 0, vx: 0, vy: 0, x: 0, y: 0 };
	const pointer = { inside: false, x: 0, y: 0 };
	let canvas = stage.querySelector(".c-cloud");
	let cloud;
	let gathered = 0;
	let place;
	let held;

	const measure = () => {
		const box = stage.getBoundingClientRect();
		const still = holder.getBoundingClientRect();
		const under = mark.getBoundingClientRect();
		const type = Number.parseFloat(getComputedStyle(mark).fontSize);
		place = {
			center: [still.left - box.left + still.width / 2, still.top - box.top + still.height / 2],
			height: box.height,
			line: { tall: Math.max(2, type * 0.1), thick: Math.max(0.6, type * 0.05), wave: type * 0.9, width: under.width, x: under.left - box.left, y: under.bottom - box.top - type * 0.06 },
			// The points set off when the first screen is on its way out, and arrive with the code in the middle.
			from: hero.offsetHeight * 0.12,
			scale: still.width / 2.2,
			to: under.top - box.top + stage.offsetTop - innerHeight * 0.55,
			width: box.width,
		};
		const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(5.5e6 / (box.width * box.height)));
		cloud.resize(box.width, box.height, Math.max(1, ratio));
	};
	const wanted = () => Math.min(1, Math.max(0, (scrollY - place.from) / Math.max(1, place.to - place.from)));
	const run = animate((seconds) => {
		if (!cloud) {
			return false;
		}
		const goal = wanted();
		gathered += (goal - gathered) * (1 - Math.exp(-seconds * 5));
		if (Math.abs(goal - gathered) < 0.0005) {
			gathered = goal;
		}
		if (!held) {
			angles[0] += spin.x * seconds;
			angles[1] += spin.y * seconds;
			const slow = Math.exp(-seconds * 2.2);
			spin.x *= slow;
			spin.y *= slow;
			if (Math.hypot(spin.x, spin.y) < 0.004) {
				spin.x = spin.y = 0;
			}
		}
		angles[0] = Math.min(0.9, Math.max(-0.7, angles[0]));
		// Only a pointer that's passing through moves them. Once it rests, they come back around it.
		const wantedReady = pointer.inside && !held ? 1 : 0;
		ready += Math.max(-seconds / 0.8, Math.min(seconds / 1.1, wantedReady - ready));
		const follow = 1 - Math.exp(-seconds * 9);
		const [beforeX, beforeY] = [push.x, push.y];
		push.x += (pointer.x - push.x) * follow;
		push.y += (pointer.y - push.y) * follow;
		push.vx = Math.max(-700, Math.min(700, (push.x - beforeX) / seconds));
		push.vy = Math.max(-700, Math.min(700, (push.y - beforeY) / seconds));
		const pace = Math.min(1, Math.hypot(push.vx, push.vy) / 380) * ready;
		push.strength += (pace - push.strength) * (1 - Math.exp(-seconds * 6));
		const following = Math.hypot(pointer.x - push.x, pointer.y - push.y) > 0.4;
		const moving = cloud.step({ angles, center: place.center, gathered, line: place.line, push, scale: place.scale, seconds });
		cloud.draw();
		quiet = following || ready !== wantedReady || gathered !== goal || spin.x || spin.y || held ? 0 : quiet + seconds;
		return quiet < 0.4 || moving;
	});
	let quiet = 0;
	const wake = () => {
		quiet = 0;
		run();
	};

	const start = () => {
		if (cloud) {
			return;
		}
		cloud = new Cloud(canvas, { count: innerWidth < 960 ? 13000 : 24000, mode });
		canvas.addEventListener("webglcontextlost", stop);
		measure();
		gathered = wanted();
		cloud.step({ angles, center: place.center, gathered, line: place.line, scale: place.scale, seconds: 0, still: true });
		cloud.draw();
		root.dataset.cloud = "";
	};
	const stop = () => {
		if (!cloud) {
			return;
		}
		// A canvas can't be drawn on again once it has let go of the graphics card, so a new one takes its place.
		const next = canvas.cloneNode();
		canvas.replaceWith(next);
		canvas = next;
		const last = cloud;
		cloud = undefined;
		last.free();
		delete root.dataset.cloud;
	};
	start();
	new IntersectionObserver((entries) => {
		if (entries.at(-1).isIntersecting) {
			start();
		} else {
			stop();
		}
	}, { rootMargin: "300px" }).observe(stage);
	let waiting;
	new ResizeObserver(() => {
		clearTimeout(waiting);
		waiting = setTimeout(() => {
			if (cloud) {
				measure();
				wake();
			}
		}, 60);
	}).observe(stage);
	document.fonts.ready.then(() => {
		if (cloud) {
			measure();
			wake();
		}
	});
	if (reduced) {
		return;
	}
	addEventListener("scroll", () => {
		if (cloud && Math.abs(wanted() - gathered) > 0.0005) {
			wake();
		}
	}, { passive: true });

	const move = (event) => {
		const box = stage.getBoundingClientRect();
		pointer.x = event.clientX - box.left;
		pointer.y = event.clientY - box.top;
	};
	let entering;
	stage.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch") {
			return;
		}
		move(event);
		if (pointer.inside) {
			wake();
			return;
		}
		entering ??= setTimeout(() => {
			entering = undefined;
			if (ready === 0) {
				push.x = pointer.x;
				push.y = pointer.y;
			}
			pointer.inside = true;
			wake();
		}, 220);
	}, { passive: true });
	stage.addEventListener("pointerleave", () => {
		clearTimeout(entering);
		entering = undefined;
		pointer.inside = false;
		wake();
	});
	holder.addEventListener("pointerdown", (event) => {
		if (event.button) {
			return;
		}
		holder.setPointerCapture(event.pointerId);
		held = { at: event.timeStamp, x: event.clientX, y: event.clientY };
		spin.x = spin.y = 0;
	});
	holder.addEventListener("pointermove", (event) => {
		if (!held) {
			return;
		}
		const [across, down] = [event.clientX - held.x, event.clientY - held.y];
		const seconds = Math.max(0.008, (event.timeStamp - held.at) / 1000);
		angles[1] += across * 0.007;
		angles[0] += event.pointerType === "touch" ? 0 : down * 0.005;
		spin.y = spin.y * 0.5 + Math.max(-4, Math.min(4, (across * 0.007) / seconds)) * 0.5;
		held = { at: event.timeStamp, x: event.clientX, y: event.clientY };
		wake();
	});
	for (const kind of ["pointerup", "pointercancel"]) {
		holder.addEventListener(kind, (event) => {
			if (held && event.timeStamp - held.at > 80) {
				spin.y = 0;
			}
			held = undefined;
			wake();
		});
	}
}

addLine();
underlineReports();
addCloud().catch(() => {});

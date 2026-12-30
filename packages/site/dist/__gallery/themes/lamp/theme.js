import { breakTitle } from "../../kits/color/words.js";

breakTitle();

// The lamp drifts a little toward the pointer. It waits before it moves, takes seconds to arrive, and draws nothing once it has.
const glow = document.querySelector(".glow");
if (glow && !gallery.reduced && matchMedia("(pointer: fine)").matches) {
	const reach = gallery.mode === "light" ? -14 : 44;
	const settle = 1.6;
	let at = [0, 0];
	let speed = [0, 0];
	let goal = [0, 0];
	let running = false;
	let waiting;
	let before = 0;

	const step = (now) => {
		// A critically damped spring, in steps short enough to stay stable after a dropped frame.
		let time = Math.min((now - before) / 1000, 0.1);
		before = now;
		for (; time > 0; time -= 0.016) {
			const slice = Math.min(time, 0.016);
			for (const axis of [0, 1]) {
				const pull = (4 / settle ** 2) * (goal[axis] - at[axis]) - (4 / settle) * speed[axis];
				speed[axis] += pull * slice;
				at[axis] += speed[axis] * slice;
			}
		}
		glow.style.transform = `translate(${at[0].toFixed(2)}px, ${at[1].toFixed(2)}px)`;
		const moving = [0, 1].some((axis) => Math.abs(goal[axis] - at[axis]) > 0.1 || Math.abs(speed[axis]) > 0.1);
		running = moving && !document.hidden;
		if (running) {
			requestAnimationFrame(step);
		}
	};
	const aim = (x, y) => {
		goal = [x, y];
		clearTimeout(waiting);
		if (!running) {
			waiting = setTimeout(() => {
				running = true;
				before = performance.now();
				requestAnimationFrame(step);
			}, 200);
		}
	};
	const hero = glow.closest(".hero-lamp");
	hero.addEventListener("pointermove", (event) => {
		aim((event.clientX / innerWidth - 0.3) * 2 * reach, (event.clientY / innerHeight - 0.45) * reach);
	}, { passive: true });
	hero.addEventListener("pointerleave", () => aim(0, 0));
}

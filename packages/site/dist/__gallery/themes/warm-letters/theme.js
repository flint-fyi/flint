import { underlineReports } from "../../kits/poster/kit.mjs";
import { drawLine, readLetters, restingHeats } from "./warm.mjs";

const root = document.documentElement;
const title = document.querySelector("h1#_top:not(.k-home *)");
const { reduced } = globalThis.gallery;

// What a rule does and its facts go in the title's block.
const lede = document.querySelector(".sl-markdown-content > .lede");
const details = document.querySelector(".sl-markdown-content > .details");
if (title && lede && details) {
	const under = document.createElement("div");
	under.className = "k-under";
	under.append(lede, details);
	title.after(under);
}

// How long the pointer has to stay near before anything warms, in milliseconds, and how quickly letters then warm and cool.
const patience = 220;
const warming = 3.4;
const cooling = 2.6;

const fetching = Promise.all([
	fetch(new URL("letters.json", import.meta.url)).then((response) => response.json()),
	fetch(new URL("letters.bin", import.meta.url)).then((response) => response.arrayBuffer()),
]);

// One line of letters: what it says, how it's set, and how hot each letter is now.
function line(path, text, settings) {
	const rest = restingHeats(text, settings);
	return { heats: [...rest], path, rest, settings, speeds: rest.map(() => 0), text };
}

function render(font, one) {
	const { middles, path } = drawLine(font, one.text, one.heats, one.settings);
	one.middles = middles;
	one.path.setAttribute("d", path);
}

// Lines of a page are drawn at their real size, since how wide they are decides which letters they get.
function build(font, heading, settings) {
	const text = heading.textContent.trim();
	if (![...text].every((letter) => font.letters.has(letter))) {
		return undefined;
	}
	const words = Object.assign(document.createElement("span"), { className: "sr-only", textContent: text });
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("aria-hidden", "true");
	heading.replaceChildren(words, svg);
	heading.classList.add("k-warm");
	return { lines: [], settings, svg, text };
}

// A long name on a phone goes on two or three lines, broken where its words are.
function rows(text, space) {
	if (space > 560 || text.length < 19) {
		return [text];
	}
	const most = Math.max(13, Math.ceil(text.length / 3) + 1);
	const found = [""];
	for (const word of text.match(/[A-Z]*[^A-Z\s]*\s*/g).filter(Boolean)) {
		if (found.at(-1) && (found.at(-1) + word.trimEnd()).length > most) {
			found.push("");
		}
		found[found.length - 1] += word;
	}
	return found.map((row) => row.trimEnd());
}

function fit(font, poster, space) {
	const { settings, svg, text } = poster;
	const parts = rows(text, space);
	if (parts.join("\n") !== poster.lines.map((one) => one.text).join("\n")) {
		poster.lines = parts.map((part) => line(document.createElementNS(svg.namespaceURI, "path"), part, { ...settings }));
		svg.replaceChildren(...poster.lines.map((one) => one.path));
	}
	let down = 0;
	for (const one of poster.lines) {
		const size = Math.min(settings.size, Math.max(44, space * settings.share));
		const measured = drawLine(font, one.text, one.heats, { ...settings, size, space });
		Object.assign(one.settings, { baseline: down + measured.size * 0.74, size: measured.size, space });
		down += measured.size * 0.96;
		render(font, one);
	}
	svg.setAttribute("viewBox", `0 0 ${space} ${down.toFixed(1)}`);
	svg.style.blockSize = `${down.toFixed(1)}px`;
	svg.style.inlineSize = `${space}px`;
}

function follow(font, posters) {
	let frame = 0;
	let last = 0;
	let pointer;
	const visible = new Set();
	const watcher = new IntersectionObserver((entries) => {
		for (const { isIntersecting, target } of entries) {
			const poster = posters.find(({ svg }) => svg === target);
			visible[isIntersecting ? "add" : "delete"](poster);
		}
	});
	for (const { svg } of posters) {
		watcher.observe(svg);
	}

	function step(now) {
		const passed = Math.min(now - last, 50) / 1000;
		last = now;
		let busy = false;
		const seen = [...visible].map((poster) => ({ box: poster.svg.getBoundingClientRect(), poster }));
		for (const { box, poster } of seen) {
			const scale = poster.svg.viewBox.baseVal.width / box.width;
			// The pointer's reach is the same on the screen however large the line is drawn.
			const reach = Math.max(70, Math.min(170, box.width * 0.13)) * scale;
			for (const one of poster.lines) {
				const { baseline, reachHeat = 1, size } = one.settings;
				const down = pointer && (((pointer.y - box.top) * scale - (baseline - size * 0.36)) / reach) * 0.8;
				let moved = false;
				// Close by, the resting wave gives way, so the heat is where the pointer is.
				const here = pointer && now - pointer.since > patience ? reachHeat * Math.exp(-down * down) : 0;
				for (const [index, rest] of one.rest.entries()) {
					const across = here && ((pointer.x - box.left) * scale - one.middles[index]) / reach;
					const target = rest * (1 - here * 0.8) + here * (1 - rest * 0.2) * Math.exp(-across * across);
					const gap = target - one.heats[index];
					if (Math.abs(gap) > 0.002 || Math.abs(one.speeds[index]) > 0.01) {
						// A spring with no bounce: it sets off and arrives gently, even if the pointer jumps.
						const pull = gap > 0 ? warming : cooling;
						one.speeds[index] += (pull * pull * gap - 2 * pull * one.speeds[index]) * passed;
						one.heats[index] = Math.min(1, Math.max(0, one.heats[index] + one.speeds[index] * passed));
						moved = true;
					}
				}
				if (moved) {
					render(font, one);
					busy = true;
				}
			}
		}
		const waiting = pointer && now - pointer.since <= patience;
		frame = busy || waiting ? requestAnimationFrame(step) : 0;
	}
	function wake() {
		if (!frame && visible.size) {
			last = performance.now();
			frame = requestAnimationFrame(step);
		}
	}
	addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType === "touch") {
				return;
			}
			const near = [...visible].some(({ svg }) => event.target instanceof Node && svg.parentElement.parentElement.contains(event.target));
			if (near) {
				pointer = { since: pointer?.since ?? performance.now(), x: event.clientX, y: event.clientY };
				wake();
			} else if (pointer) {
				pointer = undefined;
				wake();
			}
		},
		{ passive: true },
	);
	document.addEventListener("pointerleave", () => {
		pointer = undefined;
		wake();
	});
}

let font;
let posters = [];
try {
	const [info, buffer] = await fetching;
	font = readLetters(info, buffer);
	const made = [
		...[...document.querySelectorAll(".k-warm")].map((heading) => build(font, heading, { crest: Number(heading.dataset.crest), share: 0.15, size: Number(heading.dataset.size), stretch: 2.2 })),
		// On pages for reading, the wave is slight and the pointer adds little to it.
		title && build(font, title, { cold: 480, crest: 0.62, hot: 820, reachHeat: 0.45, share: 0.17, size: 150, strength: 0.5, stretch: 0.8 }),
	].filter(Boolean);
	const resize = () => {
		const spaces = made.map(({ svg }) => Math.floor(svg.parentElement.clientWidth));
		for (const [index, poster] of made.entries()) {
			if (spaces[index] && spaces[index] !== poster.lines[0]?.settings.space) {
				fit(font, poster, spaces[index]);
			}
		}
	};
	resize();
	addEventListener("resize", resize, { passive: true });
	posters = [
		...made,
		...[...document.querySelectorAll(".k-poster")].map((svg) => ({ lines: [...svg.querySelectorAll("path")].map((path) => line(path, path.dataset.line, JSON.parse(path.dataset.settings))), svg })),
	];
} finally {
	root.dataset.readyWarm = "";
}
if (!reduced && matchMedia("(hover: hover)").matches) {
	for (const poster of posters) {
		for (const one of poster.lines) {
			one.middles ??= drawLine(font, one.text, one.heats, one.settings).middles;
		}
	}
	follow(font, posters);
}

await underlineReports();

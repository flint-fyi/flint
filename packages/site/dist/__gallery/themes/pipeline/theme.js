import { inline, linkNeighbors, make, openExamples, refine, root, rule, underlineReports, writeMessages } from "../../kits/blueprint/kit.js";

// The language each plugin's rules read, from the plugins' source.
const languages = {
	astro: "Astro", browser: "TypeScript", changesets: "Markdown", css: "CSS", flint: "TypeScript", json: "JSON", jsx: "TypeScript", md: "Markdown",
	node: "TypeScript", "package-json": "JSON", spelling: "Any text", svelte: "Svelte", ts: "TypeScript", vitest: "TypeScript", vue: "Vue", yaml: "YAML",
};

function startLine() {
	const details = rule && document.querySelector(".sl-markdown-content > .details");
	if (details) {
		details.prepend(make("dt", { textContent: "Language" }), make("dd", { textContent: languages[rule.plugin] }));
	}
}

refine(openExamples, startLine);
linkNeighbors();
underlineReports().then((results) => {
	writeMessages(results);
	const messages = [...new Set(results.flatMap((result) => result.messages))];
	const details = document.querySelector(".sl-markdown-content > .details");
	if (messages.length > 0) {
		const more = messages.length > 1 ? `, and ${messages.length - 1} more` : "";
		details.append(make("dt", { textContent: messages.length > 1 ? "Reports" : "Report" }), make("dd", { className: "p-says" }, make("a", { href: "#examples" }, ...inline(messages[0].replace(/\.$/, "")), more)));
	}
});

// The drawing on the homepage
const machine = document.querySelector(".p-machine");
if (machine) {
	const stages = [...machine.querySelectorAll(".p-stages button")];
	const files = [...machine.querySelectorAll(".p-file")];
	const outs = machine.querySelector(".p-outs");
	const drawing = machine.querySelector(".p-drawing");
	const pulse = machine.querySelector(".p-pulse");
	const byLanguage = ["ts", "json", "json", "md", "yaml"];
	// How far along the drawing each stage is, as a part of its width.
	const ends = [0.125, 0.345, undefined, 0.9];
	let track = 0;
	let stage;
	let at = 0;
	let frame;

	const lengthAt = (path, x) => {
		let low = 0;
		let high = path.getTotalLength();
		while (high - low > 0.5) {
			const middle = (low + high) / 2;
			if (path.getPointAtLength(middle).x < x) {
				low = middle;
			} else {
				high = middle;
			}
		}
		return low;
	};

	const light = (next) => {
		stage = next;
		for (const [index, button] of stages.entries()) {
			button.setAttribute("aria-pressed", String(index === next));
		}
		if (next === undefined) {
			delete outs.dataset.stage;
		} else {
			outs.dataset.stage = next;
		}
	};

	// Sends a pulse along the file's line, from where the last one stopped or from the start.
	function send(to) {
		cancelAnimationFrame(frame);
		if (globalThis.gallery.reduced || drawing.querySelector("svg").getBoundingClientRect().width === 0) {
			light(to);
			return;
		}
		const path = machine.querySelector(`.p-live [data-track="${track}"]`);
		const { height, width } = drawing.getBoundingClientRect();
		const x = to === 2 ? (Number.parseFloat(machine.querySelector(`.p-spot[data-track="${track}"]`).style.left) / 100) * 1200 : ends[to] * 1200;
		const goal = lengthAt(path, x);
		const from = at > 0 && at < goal ? at : 0;
		const duration = 500 + (goal - from) * 1.3;
		const start = performance.now();
		pulse.dataset.on = "";
		const step = (now) => {
			const part = Math.min(1, Math.max(0, (now - start) / duration));
			at = from + (goal - from) * (part < 0.5 ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2);
			const point = path.getPointAtLength(at);
			pulse.style.transform = `translate(${(point.x / 1200) * width}px, ${(point.y / 330) * height}px)`;
			if (part < 1) {
				frame = requestAnimationFrame(step);
				return;
			}
			light(to);
			setTimeout(() => {
				if (stage === to) {
					delete pulse.dataset.on;
				}
			}, 700);
		};
		frame = requestAnimationFrame(step);
	}

	function choose(next) {
		track = next;
		at = 0;
		for (const [index, file] of files.entries()) {
			file.setAttribute("aria-pressed", String(index === next));
		}
		for (const node of machine.querySelectorAll(".p-language")) {
			node.toggleAttribute("data-on", node.dataset.language === byLanguage[next]);
		}
		for (const part of machine.querySelectorAll(".p-live [data-track], .p-spot")) {
			part.toggleAttribute("data-on", Number(part.dataset.track) === next);
		}
		for (const out of outs.children) {
			out.hidden = Number(out.dataset.track) !== next;
		}
	}

	for (const [index, file] of files.entries()) {
		file.addEventListener("click", () => {
			light();
			choose(index);
			send(3);
		});
	}
	let timer;
	for (const [index, button] of stages.entries()) {
		const go = () => {
			clearTimeout(timer);
			if (stage !== index) {
				send(index);
			}
		};
		button.addEventListener("click", go);
		button.addEventListener("pointerenter", ({ pointerType }) => {
			if (pointerType === "mouse") {
				timer = setTimeout(go, 240);
			}
		});
		button.addEventListener("pointerleave", () => clearTimeout(timer));
	}
	machine.addEventListener("pointerleave", () => {
		cancelAnimationFrame(frame);
		delete pulse.dataset.on;
		at = 0;
		light();
	});
}

root.dataset.readyPipeline = "";

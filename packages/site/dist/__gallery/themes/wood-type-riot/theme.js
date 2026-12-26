import { headerLinks, keepMenu, rule, split, underlineReports, verdictTabs } from "/__gallery/kits/signs/kit.mjs";
import { faces } from "./faces.js";

const root = document.documentElement;
const phone = innerWidth < 800;
const inks = ["blue", "red", "black"];

// The same name always comes out of the case the same way.
function hash(text) {
	let value = 7;
	for (const character of text) {
		value = (value * 31 + character.codePointAt(0)) % 1_000_003;
	}
	return value;
}

const known = (text) => [...text].every((character) => character >= " " && character <= "~");

/** How wide and high a line's ink is in this face, for a font size of 1. */
function measure(face, text) {
	const letters = [...text].map((character) => face.letters[character.charCodeAt(0) - 32]);
	const left = letters[0][1] / 1000;
	const width = letters.reduce((sum, [advance]) => sum + advance, 0) / 1000 - left - letters.at(-1)[2] / 1000;
	return { bottom: /[gjpqy(),;]/.test(text) ? face.heights[2] / 1000 : 0.015, left, top: face.heights[/^[acemnorsuvwxz\s]+$/.test(text) ? 0 : 1] / 1000, width };
}

function lineOf(face, text, ink, size) {
	const line = document.createElement("span");
	line.className = `set ${ink}`;
	line.textContent = text;
	line.style.fontFamily = `"${face.family}"`;
	for (const [name, value] of Object.entries(size)) {
		line.style.setProperty(`--${name}`, value.toFixed(4));
	}
	return line;
}

/** Breaks a name into the lines of a bill: about as many letters in each, and no line of one or two. */
function breakUp(text) {
	const joiner = text.includes(" ") ? " " : "";
	const lines = joiner ? text.split(" ") : text.split(/(?<=[a-z\d])(?=[A-Z])/);
	const join = (at) => lines.splice(at, 2, lines[at] + joiner + lines[at + 1]);
	for (let at = 0; at < lines.length && lines.length > 1; ) {
		if (lines[at].length < 3) {
			join(Math.min(at, lines.length - 2));
			at = 0;
		} else {
			at += 1;
		}
	}
	const smallest = () => {
		const sums = lines.slice(1).map((line, at) => line.length + lines[at].length);
		return [Math.min(...sums), sums.indexOf(Math.min(...sums))];
	};
	while (lines.length > 1) {
		const [length, at] = smallest();
		if (lines.length <= 4 && !(joiner && length < 13)) {
			break;
		}
		join(at);
	}
	return lines;
}

/** Sets a title in wood type: a different face for every line, each as wide as the page. */
function setType(title, room) {
	const text = title.textContent.trim();
	if (!known(text)) {
		return;
	}
	const seed = hash(text);
	const lines = breakUp(text);
	const isCatch = (line) => lines.length > 1 && line.length < 5;
	const filling = lines.filter((line) => !isCatch(line)).length || 1;
	const ideal = Math.min(room / filling, phone ? 0.3 : 0.2);
	const used = new Set();
	const type = document.createElement("span");
	type.className = "type";
	type.ariaHidden = "true";
	for (const [index, line] of lines.entries()) {
		const ink = inks[(seed + index) % 3];
		const [face, size] = faces
			.map((each, at) => {
				const measured = measure(each, line);
				const height = (measured.top + measured.bottom) / measured.width;
				const luck = (((seed + index * 7) * (at + 3)) % 101) / 101;
				return [each, measured, (isCatch(line) ? 0 : Math.abs(Math.log(height / ideal))) + luck * 0.3 + (used.has(each) ? 9 : 0)];
			})
			.sort((a, b) => a[2] - b[2])[0];
		used.add(face);
		const made = lineOf(face, line, ink, size);
		if (isCatch(line)) {
			const row = document.createElement("span");
			row.className = "catch";
			row.innerHTML = '<i class="fist right"></i><i class="fist left"></i>';
			row.firstChild.after(made);
			type.append(row);
		} else {
			type.append(made);
		}
	}
	const name = document.createElement("span");
	name.className = "sr-only";
	name.textContent = text;
	title.replaceChildren(name, type);
}

try {
	headerLinks();
	keepMenu();
	const title = root.hasAttribute("data-has-hero") ? undefined : document.querySelector("main .content-panel h1");
	if (title) {
		setType(title, (rule ? 0.34 : 0.24) * (phone ? 1.7 : 1));
	}
	if (rule) {
		root.dataset.handbill = "";
		underlineReports();
		for (const [index, tabs] of verdictTabs().entries()) {
			const panes = split(tabs);
			for (const [at, pane] of panes.entries()) {
				const word = at ? "Correct" : "Incorrect";
				const face = faces.find(({ family }) => family === (at ? "Wood Ultra" : "Wood Alfa Slab One"));
				const label = document.createElement("span");
				label.className = "sr-only";
				label.textContent = word;
				const heading = pane.querySelector(".k-verdict");
				const made = lineOf(face, word, at ? "blue" : "red", measure(face, word));
				made.ariaHidden = "true";
				// The first pair fills its columns. After that, everybody knows.
				heading.classList.toggle("big", index === 0);
				heading.replaceChildren(label, made);
			}
			const spread = document.createElement("div");
			spread.className = "spread";
			spread.append(...panes);
			tabs.replaceWith(spread);
		}
	}
} finally {
	root.setAttribute("data-ready-wood-type-riot", "");
}

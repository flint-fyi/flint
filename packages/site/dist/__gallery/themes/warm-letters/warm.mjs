// Lines of letters that always fill their width. Each letter has a heat from 0 to 1: more makes it wider and heavier, and the rest of its line makes room.
// The letters are Science Gothic's own outlines at six widths and weights, mixed here, so nothing on the page has to be laid out again.
const sizes = { L: 2, M: 2, Q: 4, Z: 0 };

export function readLetters(info, buffer) {
	const numbers = new Int16Array(buffer);
	const letters = new Map();
	const masters = info.widths.length * info.weights.length;
	let at = 0;
	for (const [letter, steps] of info.letters) {
		const length = [...steps].reduce((sum, step) => sum + sizes[step], 1);
		letters.set(letter, { length, masters: Array.from({ length: masters }, (_, index) => numbers.subarray(at + index * length, at + (index + 1) * length)), steps });
		at += masters * length;
	}
	return { ...info, letters };
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// How much of each of the six a letter takes at a width and weight.
function mix({ weights, widths }, width, weight) {
	const upper = width < widths[1] ? 1 : 2;
	const across = clamp((width - widths[upper - 1]) / (widths[upper] - widths[upper - 1]), 0, 1);
	const up = clamp((weight - weights[0]) / (weights[1] - weights[0]), 0, 1);
	const first = (upper - 1) * 2;
	return [
		[first, (1 - across) * (1 - up)],
		[first + 1, (1 - across) * up],
		[first + 2, across * (1 - up)],
		[first + 3, across * up],
	];
}

function advance(font, letter, width, weight) {
	let sum = 0;
	for (const [index, share] of mix(font, width, weight)) {
		sum += letter.masters[index][letter.length - 1] * share;
	}
	return sum;
}

/*
Fits `text` to `space` at about `size`, given each letter's heat. Returns the drawing, where each letter's middle is, and the size it took.
`stretch` is how much wider than its neighbors a hot letter gets, and `cold` and `hot` are the weights at either end.
*/
export function drawLine(font, text, heats, { baseline = 0, cold = 250, hot = 900, size, space, stretch = 2.4 }) {
	const letters = [...text].map((letter) => font.letters.get(letter));
	const [low, , high] = font.widths;
	const weights = heats.map((heat) => cold + (hot - cold) * heat);
	const widthAt = (base, index) => clamp(base * (1 + stretch * heats[index]), low, high);
	const total = (base) => letters.reduce((sum, letter, index) => sum + advance(font, letter, widthAt(base, index), weights[index]), 0);
	let from = low / (1 + stretch);
	let to = high;
	const narrowest = total(from);
	const wanted = (space * font.units) / size;
	const scale = (narrowest > wanted ? space / narrowest : size / font.units) || 0;
	for (let step = 0; step < 14; step += 1) {
		const middle = (from + to) / 2;
		if (total(middle) * scale > space) {
			to = middle;
		} else {
			from = middle;
		}
	}
	let x = 0;
	let path = "";
	const middles = [];
	for (const [index, letter] of letters.entries()) {
		const shares = mix(font, widthAt(from, index), weights[index]);
		const [[a, p], [b, q], [c, r], [d, s]] = shares;
		const [first, second, third, fourth] = [letter.masters[a], letter.masters[b], letter.masters[c], letter.masters[d]];
		const value = (at) => (first[at] * p + second[at] * q + third[at] * r + fourth[at] * s) * scale;
		let at = 0;
		for (const step of letter.steps) {
			path += step;
			for (let pair = sizes[step]; pair > 0; pair -= 2, at += 2) {
				path += `${(x + value(at)).toFixed(1)} ${(baseline - value(at + 1)).toFixed(1)}${pair > 2 ? " " : ""}`;
			}
		}
		const wide = value(letter.length - 1);
		middles.push(x + wide / 2);
		x += wide;
	}
	return { middles, path, size: scale * font.units, width: x };
}

// The wave that a line keeps when nobody is near: one long swell, further along on each line.
export function restingHeats(text, { crest = 0.3, strength = 1, swell = 0.9 } = {}) {
	const count = [...text].length;
	return Array.from({ length: count }, (_, index) => strength * ((1 + Math.cos((2 * Math.PI * ((index + 0.5) / count - crest)) / swell)) / 2) ** 1.7);
}

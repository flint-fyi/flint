/*
Reed-Kellogg sentence diagrams, drawn from a short notation:

  Reports | ~using(in:expressions) | operator(the; comma)

  a | b | c        subject, verb and object. `a | b \ c` for a complement.
  word(x; y)       x and y modify the word, on slanted lines
  in:word          a preposition and its object
  %missing | x     a participle and its object
  ~using | x       a gerund, on a pedestal
  <that: a | b>    a clause used as a noun, on a pedestal
  ^that | a        a relative clause, tied to its word by a dotted line
  {and; a; b}      things joined by a conjunction
  word=other       an appositive, in parentheses
  `anything`       a word with punctuation in it
*/

export function parse(source) {
	let at = 0;
	const skip = () => {
		while (source[at] === " ") {
			at += 1;
		}
	};
	const take = (mark) => {
		skip();
		if (source[at] !== mark) {
			return false;
		}
		at += 1;
		return true;
	};
	const expect = (mark) => {
		if (!take(mark)) {
			throw new Error(`Expected ${mark} at ${at} in ${source}`);
		}
	};
	const word = () => {
		skip();
		if (take("`")) {
			const end = source.indexOf("`", at);
			const text = source.slice(at, end);
			at = end + 1;
			return { literal: true, text };
		}
		const start = at;
		while (at < source.length && !"()|\\;{}~<>=^%:`".includes(source[at])) {
			at += 1;
		}
		return { text: source.slice(start, at).trim() };
	};
	const list = (item) => {
		const items = [];
		expect("(");
		do {
			items.push(item());
		} while (take(";"));
		expect(")");
		return items;
	};
	const modifiers = () => {
		skip();
		return source[at] === "(" ? list(modifier) : [];
	};
	const joined = (item) => {
		const conjunction = word().text;
		const items = [];
		while (take(";")) {
			items.push(item());
		}
		expect("}");
		return { conjunction, items, kind: "joined" };
	};
	function modifier() {
		if (take("^")) {
			return { clause: clause(), kind: "relative" };
		}
		if (take("%")) {
			const participle = { ...word(), kind: "participle", modifiers: modifiers() };
			return take("|") ? { ...participle, object: nominal() } : participle;
		}
		if (take("{")) {
			return { ...joined(word), kind: "joined words" };
		}
		const first = word();
		return take(":") ? { ...first, kind: "preposition", object: nominal() } : { ...first, kind: "word", modifiers: modifiers() };
	}
	function nominal() {
		if (take("~")) {
			const gerund = { ...word(), kind: "gerund", modifiers: modifiers() };
			return take("|") ? { ...gerund, object: nominal() } : gerund;
		}
		if (take("<")) {
			const { text } = word();
			expect(":");
			const inner = clause();
			expect(">");
			return { clause: inner, kind: "noun clause", text };
		}
		if (take("{")) {
			return joined(nominal);
		}
		const noun = { ...word(), kind: "noun", modifiers: modifiers() };
		return take("=") ? { ...noun, appositive: word().text } : noun;
	}
	function clause() {
		const subject = nominal();
		expect("|");
		const verb = { ...word(), kind: "noun", modifiers: modifiers() };
		if (take("|")) {
			return { object: nominal(), subject, verb };
		}
		return take("\\") ? { complement: nominal(), subject, verb } : { subject, verb };
	}
	return clause();
}

const slope = (58 * Math.PI) / 180;
const cos = Math.cos(slope);
const sin = Math.sin(slope);

/*
Each piece comes back with its size around the point where it starts, and a function that draws it from there.
`line` is how much baseline it needs, and `width` how far anything of it reaches.
*/
function createLayout({ measure, size: full, stacked }) {
	const shapes = [];
	let words = 0;
	const line = (x1, y1, x2, y2, kind = "line") => shapes.push({ kind, x1, x2, y1, y2 });
	const label = (item, x, y, size, options) => shapes.push({ kind: "text", literal: item.literal, size, text: item.text, word: options?.silent ? undefined : words++, x, y, ...options });

	// Everything that hangs under a baseline, from the left.
	function hang(modifiers, size, start) {
		const clear = size * 0.45;
		const slants = modifiers.filter(({ kind }) => kind !== "relative");
		const relatives = modifiers.filter(({ kind }) => kind === "relative");
		const pieces = [];
		let x = start;
		let reach = 0;
		let down = 0;
		if (relatives.length > 0) {
			x += size * 0.7;
		}
		const sized = slants.map((item) => {
			if (item.kind === "word") {
				const length = measure(item, size) + size * 1.05;
				const own = item.modifiers.length > 0 ? size * 1.7 : 0;
				return { down: length * sin + (own ? size * 0.4 : 0), item, length, lead: own, next: size * 1.5, right: length * cos + size * 0.2 };
			}
			if (item.kind === "joined words") {
				const lengths = item.items.map((each) => measure(each, size) + size * 1.05);
				const gap = Math.max(size * 1.7, measure({ text: item.conjunction }, size * 0.8) + size * 1.1);
				return { down: Math.max(...lengths) * sin, gap, item, lead: 0, lengths, next: gap * (lengths.length - 1) + size * 1.5, right: gap * (lengths.length - 1) + lengths.at(-1) * cos };
			}
			if (item.kind === "participle") {
				const width = measure(item, size);
				const bend = size * 1.55;
				const flat = width + size * 0.75;
				const below = hang(item.modifiers, size, flat * 0.5);
				const object = item.object && nominal(item.object, size);
				const run = Math.max(flat, below.line);
				const divider = object ? size * 0.35 : 0;
				const drop = Math.max(bend * sin, (object?.up ?? 0) * 0.5 + bend * sin);
				const wide = bend * cos + run + divider + (object?.width ?? 0);
				return { below, bend, divider, down: drop + Math.max(below.down, object?.down ?? 0), drop, item, lead: 0, next: Math.max(wide, bend * cos + below.width) - bend * cos * 0.2, object, right: Math.max(wide, bend * cos + below.width), run };
			}
			const object = nominal(item.object, size);
			const length = Math.max(measure(item, size) + size * 1.15, (object.up + size * 0.35) / sin);
			return { down: length * sin + object.down, item, lead: 0, length, next: object.width + clear, object, right: length * cos + object.width };
		});
		// Stacked, each phrase drops low enough to pass under everything to its right, which keeps long ones narrow.
		if (stacked) {
			let deepest = 0;
			for (const each of [...sized].reverse()) {
				if (each.object && each.item.kind === "preposition") {
					if (deepest > 0) {
						each.length = Math.max(each.length, (deepest + each.object.up + size * 0.25) / sin);
						each.down = each.length * sin + each.object.down;
						each.right = each.length * cos + each.object.width;
					}
					each.next = size * 1.5;
				}
				deepest = Math.max(deepest, each.down);
			}
		}
		for (const each of sized) {
			x += each.lead;
			pieces.push({ ...each, x });
			reach = Math.max(reach, x + each.right);
			down = Math.max(down, each.down);
			x += each.next;
		}
		const attached = pieces.length > 0 ? pieces.at(-1).x + size * 0.6 : start;
		for (const { clause: source } of relatives) {
			const inner = clause(source, size);
			const y = down + inner.up + size * 0.55;
			pieces.push({ inner, item: { kind: "relative" }, x: start, y });
			reach = Math.max(reach, start + inner.width);
			down = y + inner.down;
		}
		return {
			down,
			draw(left, top) {
				for (const piece of pieces) {
					drawModifier(piece, left + piece.x, top, size);
				}
			},
			line: Math.max(attached, relatives.length > 0 ? start + size * 0.5 : 0),
			width: reach,
		};
	}

	function slanted(item, x, y, size, length) {
		line(x, y, x + length * cos, y + length * sin);
		label(item, x + size * 0.6 * cos + size * 0.24 * sin, y + size * 0.6 * sin - size * 0.24 * cos, size, { angle: 58 });
	}

	function drawModifier(piece, x, y, size) {
		const { item } = piece;
		if (item.kind === "word") {
			slanted(item, x, y, size, piece.length);
			for (const own of item.modifiers) {
				const from = { x: x + piece.length * 0.4 * cos, y: y + piece.length * 0.4 * sin };
				line(from.x, from.y, from.x - size * 1.25, from.y);
				slanted(own, from.x - size * 1.25, from.y, size * 0.92, measure(own, size * 0.92) + size * 0.7);
			}
		} else if (item.kind === "joined words") {
			for (const [index, word] of item.items.entries()) {
				slanted(word, x + index * piece.gap, y, size, piece.lengths[index]);
			}
			for (let index = 1; index < item.items.length; index += 1) {
				const left = x + (index - 1) * piece.gap + (Math.min(...piece.lengths) - size * 0.1) * cos;
				const low = y + (Math.min(...piece.lengths) - size * 0.1) * sin;
				line(left, low, left + piece.gap, low, "dotted");
				label({ text: item.conjunction }, left + (piece.gap - measure({ text: item.conjunction }, size * 0.8)) / 2 + size * 0.1, low + size * 0.8, size * 0.8, {});
			}
		} else if (item.kind === "participle") {
			const turn = { x: x + piece.bend * cos, y: y + piece.drop };
			const end = turn.x + piece.run;
			const path = `M${x} ${y}L${turn.x - size * 0.7 * cos} ${turn.y - size * 0.7 * sin}Q${turn.x} ${turn.y} ${turn.x + size * 0.85} ${turn.y}L${end} ${turn.y}`;
			shapes.push({ d: path, kind: "path" });
			const long = piece.drop / sin;
			label(item, 0, 0, size, { d: path, offset: long + size * 0.12 });
			piece.below.draw(turn.x, turn.y);
			if (piece.object) {
				line(end + piece.divider * 0.5, turn.y, end + piece.divider * 0.5, turn.y - size * 0.95);
				line(end, turn.y, end + piece.divider, turn.y);
				piece.object.draw(end + piece.divider, turn.y);
			}
		} else if (item.kind === "relative") {
			line(x + size * 0.1, y, x + piece.inner.pronoun, y + piece.y - size * 0.98, "dotted");
			piece.inner.draw(x, y + piece.y);
		} else {
			slanted(item, x, y, size, piece.length);
			piece.object.draw(x + piece.length * cos, y + piece.length * sin);
		}
	}

	function nominal(item, size) {
		if (item.kind === "joined") {
			const items = item.items.map((each) => nominal(each, size));
			const fork = size * 1.7;
			const conjunction = measure({ text: item.conjunction }, size * 0.74);
			const offsets = [0];
			for (let index = 1; index < items.length; index += 1) {
				const least = items.length === 2 ? conjunction + size * 0.9 : size * 1.8;
				offsets.push(offsets[index - 1] + Math.max(least, items[index - 1].down + items[index].up + size * 0.2));
			}
			const middle = items.length === 2 ? (offsets[1] - items[1].up * 0.1) / 2 : offsets[Math.floor((items.length - 1) / 2)];
			const placed = items.map((each, index) => ({ ...each, y: offsets[index] - middle }));
			const width = fork + Math.max(...items.map((each) => each.width));
			return {
				down: Math.max(0, placed.at(-1).y + placed.at(-1).down),
				draw(x, y) {
					for (const each of placed) {
						line(x, y, x + fork, y + each.y);
						each.draw(x + fork, y + each.y);
					}
					line(x + fork, y + placed[0].y, x + fork, y + placed.at(-1).y, "dotted");
					const center = placed.length === 2 ? (placed[0].y + placed[1].y) / 2 : placed.at(-2).y + size * 0.16 + conjunction / 2;
					label({ text: item.conjunction }, x + fork - size * 0.26, y + center + conjunction / 2, size * 0.74, { angle: -90 });
				},
				line: width,
				up: Math.max(size, items[0].up - placed[0].y),
				width,
			};
		}
		if (item.kind === "gerund" || item.kind === "noun clause") {
			const post = size * 1.75;
			const inner = item.kind === "gerund" ? gerund(item, size) : clause(item.clause, size);
			const above = item.kind === "gerund" ? 0 : size * 1.5;
			const width = inner.width + size * 0.4;
			return {
				down: Math.max(0, inner.down - post),
				draw(x, y) {
					const foot = x + size * 0.75;
					line(x, y, foot + size * 0.42, y);
					line(foot - size * 0.42, y, foot, y - size * 0.55);
					line(foot + size * 0.42, y, foot, y - size * 0.55);
					line(foot, y - size * 0.55, foot, y - post);
					if (above) {
						// The word that introduces a clause sits above its verb and only points at it.
						const verb = x + size * 0.4 + inner.verb;
						const wide = measure({ text: item.text }, size);
						line(verb - size * 0.3, y - post - size * 1.5, verb + wide + size * 0.3, y - post - size * 1.5);
						line(verb + wide / 2, y - post - size * 1.5, verb + wide / 2, y - post - size * 1.02, "dotted");
						label(item, verb, y - post - size * 1.74, size, {});
					}
					inner.draw(x + size * 0.4, y - post);
				},
				line: width,
				up: post + inner.up + above,
				width,
			};
		}
		const pad = size * 0.4;
		const appositive = item.appositive ? ` (${item.appositive})` : "";
		const wide = item.slot?.(size) ?? measure(item, size) + (appositive ? measure({ text: appositive }, size) : 0);
		const below = hang(item.modifiers ?? [], size === full ? size * 0.84 : size, pad + size * 0.1);
		const length = Math.max(wide + pad * 2, below.line);
		return {
			down: below.down,
			draw(x, y) {
				line(x, y, x + length, y);
				if (!item.slot) {
					label(item, x + pad, y - size * 0.24, size, { implied: item.implied });
					if (appositive) {
						label({ text: appositive.trim() }, x + pad + measure(item, size) + measure({ text: "\u00A0" }, size), y - size * 0.24, size, { appositive: true });
					}
				}
				below.draw(x, y);
			},
			line: length,
			up: size * 1.05,
			width: Math.max(length, below.width),
		};
	}

	function gerund(item, size) {
		const step = size * 0.5;
		const wide = measure(item, size);
		const run = wide + size * 0.7;
		const below = hang(item.modifiers, size === full ? size * 0.84 : size, run * 0.86);
		const object = item.object && nominal(item.object, size);
		const length = Math.max(run + size * 0.2, below.line);
		const start = object && object.down > 0 ? Math.max(length, below.width) : Math.max(length, below.width > length && object ? length : 0);
		return {
			down: Math.max(below.down, object?.down ?? 0),
			draw(x, y) {
				const path = `M${x} ${y - step}L${x + run * 0.1} ${y - step}C${x + run * 0.5} ${y - step} ${x + run * 0.45} ${y} ${x + run * 0.88} ${y}L${x + run} ${y}`;
				shapes.push({ d: path, kind: "path" });
				label(item, 0, 0, size, { d: path, offset: size * 0.25 });
				line(x + run, y, x + start, y);
				below.draw(x, y);
				if (object) {
					line(x + start + size * 0.15, y, x + start + size * 0.15, y - size * 0.95);
					line(x + start, y, x + start + size * 0.3, y);
					object.draw(x + start + size * 0.3, y);
				}
			},
			up: Math.max(step + size * 1.05, object?.up ?? 0),
			width: Math.max(below.width, start + (object ? size * 0.3 + object.width : 0)),
		};
	}

	function clause({ complement, object, subject, verb }, size) {
		const first = nominal(subject, size);
		const second = nominal(verb, size);
		const last = object ?? complement;
		const third = last && nominal(last, size);
		const gap = size * 0.3;
		const after = (piece, next) => (next.down > size * 2 || next.up < 0 ? Math.max(piece.line, piece.width) : piece.line);
		const verbAt = after(first, second) + gap;
		const lastAt = third ? verbAt + Math.max(second.line, third.down > 0 || second.down === 0 ? second.width : second.line) + (complement ? size * 0.75 : gap) : 0;
		const pronounAt = object?.kind === "noun" && object.text === "that" ? lastAt : 0;
		return {
			down: Math.max(first.down, second.down, third?.down ?? 0),
			draw(x, y) {
				first.draw(x, y);
				const split = x + verbAt - gap / 2;
				line(x + first.line, y, x + verbAt, y);
				line(split, y - size * 1.05, split, y + size * 0.4);
				second.draw(x + verbAt, y);
				if (third) {
					line(x + verbAt + second.line, y, x + lastAt, y);
					if (complement) {
						line(x + lastAt - size * 0.62, y - size, x + lastAt - size * 0.05, y);
					} else {
						line(x + lastAt - gap / 2, y - size * 0.95, x + lastAt - gap / 2, y);
					}
					third.draw(x + lastAt, y);
				}
			},
			pronoun: pronounAt + size * (pronounAt ? 1.1 : 0.55),
			up: Math.max(first.up, second.up, third?.up ?? 0),
			verb: verbAt + size * 0.4,
			width: Math.max(first.width, verbAt + second.width, third ? lastAt + third.width : 0),
		};
	}

	return { clause, nominal, shapes };
}

const svgNamespace = "http://www.w3.org/2000/svg";
let pathNumber = 0;

export function layOut(tree, { fonts, nominal: alone, size, stacked }) {
	const context = (layOut.canvas ??= document.createElement("canvas").getContext("2d"));
	const measure = ({ literal, text }, scale) => {
		context.font = `${fonts.weight ?? 400} 100px ${literal ? fonts.literal : fonts.word}`;
		return (context.measureText(text).width / 100) * scale * (literal ? fonts.literalScale : 1);
	};
	const { clause, nominal, shapes } = createLayout({ measure, size, stacked });
	const box = alone ? nominal(tree, size) : clause(tree, size);
	return { ...box, shapes, size };
}

export function render(box, { baselineTo, left = 0 } = {}) {
	box.shapes.length = 0;
	box.draw(left, 0);
	const height = Math.ceil(box.up + box.down + 6);
	const width = Math.ceil(Math.max(baselineTo ?? 0, box.width + left) + 2);
	const svg = document.createElementNS(svgNamespace, "svg");
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("class", "diagram");
	svg.setAttribute("height", height);
	svg.setAttribute("width", width);
	svg.setAttribute("viewBox", `0 ${-Math.ceil(box.up)} ${width} ${height}`);
	const add = (name, attributes, text) => {
		const element = document.createElementNS(svgNamespace, name);
		for (const [key, value] of Object.entries(attributes)) {
			if (value !== undefined) {
				element.setAttribute(key, typeof value === "number" ? value.toFixed(2) : value);
			}
		}
		if (text !== undefined) {
			element.textContent = text;
		}
		svg.append(element);
		return element;
	};
	const solid = [];
	const dotted = [];
	for (const shape of box.shapes) {
		if (shape.kind === "line") {
			solid.push(`M${shape.x1.toFixed(1)} ${shape.y1.toFixed(1)}L${shape.x2.toFixed(1)} ${shape.y2.toFixed(1)}`);
		} else if (shape.kind === "dotted") {
			dotted.push(`M${shape.x1.toFixed(1)} ${shape.y1.toFixed(1)}L${shape.x2.toFixed(1)} ${shape.y2.toFixed(1)}`);
		} else if (shape.kind === "path") {
			solid.push(shape.d);
		}
	}
	if (baselineTo) {
		solid.push(`M0 0H${baselineTo}`);
	}
	add("path", { class: "diagram-lines", d: solid.join("") });
	add("path", { class: "diagram-dots", d: dotted.join("") });
	for (const shape of box.shapes) {
		if (shape.kind !== "text") {
			continue;
		}
		const names = ["diagram-word", shape.literal && "literal", (shape.implied || shape.appositive) && "implied"].filter(Boolean).join(" ");
		const attributes = { class: names, "data-word": shape.word === undefined ? undefined : String(shape.word), "font-size": shape.size };
		if (shape.d) {
			const id = `diagram-path-${(pathNumber += 1)}`;
			add("path", { d: shape.d, fill: "none", id });
			const text = add("text", { ...attributes, dy: -shape.size * 0.22 });
			const along = document.createElementNS(svgNamespace, "textPath");
			along.setAttribute("href", `#${id}`);
			along.setAttribute("startOffset", shape.offset.toFixed(1));
			along.textContent = shape.text;
			text.append(along);
		} else {
			const x = shape.x.toFixed(1);
			const y = shape.y.toFixed(1);
			add("text", { ...attributes, transform: shape.angle ? `translate(${x} ${y}) rotate(${shape.angle})` : undefined, x: shape.angle ? undefined : x, y: shape.angle ? undefined : y }, shape.text);
		}
	}
	return svg;
}

// The largest size that fits. Long sentences try hanging their phrases under one another before shrinking further.
export function fit(tree, { fonts, height = Infinity, largest, smallest, width }) {
	let best;
	for (const stacked of [false, true]) {
		for (let size = largest; size >= smallest && size > (best?.size ?? 0); size -= 1) {
			const box = layOut(tree, { fonts, size, stacked });
			if (box.width <= width && box.up + box.down <= height) {
				best = box;
				break;
			}
		}
	}
	return best;
}

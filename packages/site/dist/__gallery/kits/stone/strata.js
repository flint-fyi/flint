// Draws the uneven, layered edge between two beds of stone. Seeded, so a page always has the same cliff.
export function seeded(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

export const seedFrom = (text) => [...text].reduce((total, letter) => Math.imul(total ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261);

const WIDTH = 2600;
const STEP = 20;

function wander(random, amplitude) {
	const waves = [900, 410, 173, 71].map((length, index) => [((0.8 + random() * 0.5) * Math.PI * 2) / length, random() * 6.3, amplitude * [0.5, 0.3, 0.14, 0.07][index]]);
	const jitter = amplitude * 0.07;
	return (x) => waves.reduce((total, [rate, phase, size]) => total + Math.sin(x * rate + phase) * size, (random() - 0.5) * jitter * 2);
}

// `layers` thin beds lie between the colors `above` and `below`, all slipped along one fault.
export function edge({ above, below, fault, height, layers = 3, seed, wild = 1 }) {
	const random = seeded(seed);
	const base = wander(random, height * 0.11 * wild);
	const margin = height * 0.14 * wild + Math.abs(fault?.slip ?? 0) / 2 + 2;
	const xs = Array.from({ length: WIDTH / STEP + 1 }, (_, index) => index * STEP);
	const shape = xs.map((x) => base(x));
	const faultX = fault ? (WIDTH / 2 + (fault.x ?? 0)) : Infinity;
	const slip = fault?.slip ?? 0;
	const lean = 0.32;
	const parts = [];
	const lines = [];
	for (let layer = 0; layer <= layers; layer += 1) {
		const own = wander(random, height * 0.045);
		const start = margin + ((height - margin * 2) * layer) / layers;
		const ys = shape.map((offset, index) => start + offset + own(xs[index]) * (layer === 0 ? 0.6 : 1));
		const points = (from, to, shift) =>
			xs.flatMap((x, index) => (x >= from && x <= to ? [[x, ys[index] + shift]] : []));
		const cut = (y) => faultX + (y - height / 2) * lean;
		const left = points(0, faultX - 24, -slip / 2);
		const right = points(faultX + 24, WIDTH, slip / 2);
		const line = (list) => list.map(([x, y], index) => `${index ? "L" : "M"}${x} ${y.toFixed(1)}`).join("");
		const lastLeft = left.at(-1)?.[1] ?? 0;
		const firstRight = right[0]?.[1] ?? 0;
		const meets = right.length > 0 ? [[cut(lastLeft), lastLeft], [cut(firstRight), firstRight]] : [];
		const share = 100 - Math.round((100 * (layer + (random() - 0.5) * 1.3 * (layer < layers ? 1 : 0))) / layers);
		const fill = layer === layers ? below : `color-mix(in oklab, ${above} ${Math.max(8, Math.min(92, share))}%, ${layer % 2 ? `color-mix(in oklab, ${below} 82%, var(--shade))` : below})`;
		parts.push(`<path d="${line([...left, ...meets, ...right])}V${height + 2}H0Z" style="fill:${fill}"/>`);
		lines.push(`<path d="${line([...left, ...meets.slice(0, 1)])}${right.length > 0 ? line([...meets.slice(1), ...right]) : ""}" stroke-dasharray="${Array.from({ length: 8 }, () => Math.round(40 + random() * 260)).map((dash, index) => (index % 2 ? 3 + (dash % 9) : dash)).join(" ")}"/>`);
		if (layer > 0 && layer < layers && layer % 2 === 1) {
			// Stipple, the way sand is drawn on a geologist's section.
			let dots = "";
			for (let x = random() * 20; x < WIDTH; x += 5 + random() * 22) {
				const index = Math.min(xs.length - 1, Math.round(x / STEP));
				dots += `M${x.toFixed(1)} ${(ys[index] + (x > faultX ? slip : -slip) / 2 + 4 + random() * (height * 0.6) / layers * 0.7).toFixed(1)}h.1`;
			}
			lines.push(`<path class="dots" d="${dots}"/>`);
		}
	}
	if (fault) {
		const from = height * 0.1;
		const to = height * 0.98;
		lines.push(`<path class="fault" d="M${faultX + (from - height / 2) * lean} ${from}L${faultX + (to - height / 2) * lean} ${to}"/>`);
	}
	return `<svg class="edge" aria-hidden="true" viewBox="0 0 ${WIDTH} ${height}" preserveAspectRatio="none" style="block-size:${height}px">${parts.join("")}<g class="ink">${lines.join("")}</g></svg>`;
}

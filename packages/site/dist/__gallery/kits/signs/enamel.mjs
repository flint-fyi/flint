// What makes Stern Scoutmaster's signs signs: screws, chips, a tiled wall, and the round symbols. Seeded, so they come out the same every time.
import { random } from "./woodcut.mjs";

const f = (n) => Number(n.toFixed(1));
const svg = (width, height, body, box = `0 0 ${width} ${height}`) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}">${body}</svg>\n`;

/** A slotted screw head. Whoever put these up lined none of them up. */
export function screw(angle, night) {
	const [light, mid, dark, rim] = night ? ["#a9b3bd", "#76818c", "#4a545e", "#05080c"] : ["#ffffff", "#c5ccd3", "#8a949e", "#4d5964"];
	return svg(32, 32, `<defs><linearGradient id="a" x1=".2" y1="0" x2=".8" y2="1"><stop stop-color="${light}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><circle cx="16" cy="17.500" r="14" fill="${rim}" opacity=".35"/><circle cx="16" cy="16" r="13" fill="url(#a)" stroke="${rim}" stroke-width="1.500"/><g transform="rotate(${angle} 16 16)"><path d="M4 14H28V18.500H4Z" fill="${rim}"/><path d="M4 18.500H28V19.700H4Z" fill="${light}" opacity=".8"/></g>`.replaceAll(".500", ".5").replaceAll(".700", ".7"));
}

/** Glaze comes away in shallow shells, so the outline is a ring of arcs that bulge outward and meet in soft points. */
function shells(next, count, across, down) {
	const start = next() * Math.PI;
	const points = Array.from({ length: count }, (_, i) => {
		const angle = start + ((i + (next() - 0.5) * 0.85) / count) * Math.PI * 2;
		const reach = 0.72 + next() * 0.42;
		return [20 + Math.cos(angle) * across * reach, 20 + Math.sin(angle) * down * reach];
	});
	return (by, x = 0, y = 0) => {
		const at = points.map(([px, py]) => [20 + x + (px - 20) * by, 20 + y + (py - 20) * by]);
		const arcs = at.map(([px, py], i) => {
			const [toX, toY] = at[(i + 1) % count];
			const radius = f(Math.hypot(toX - px, toY - py) * 0.62);
			return `A${radius} ${radius} 0 0 1 ${f(toX)} ${f(toY)}`;
		});
		return `M${f(at[0][0])} ${f(at[0][1])}${arcs.join("")}Z`;
	};
}

/** Where a knock has taken the glaze off: a pale ring of undercoat, and dull steel inside it with a little rust at its lower edge. */
export function chip([seed, count, across, down], night) {
	const shape = shells(random(seed), count, across, down);
	const [lip, undercoat, rust, steel] = night ? ["#05080c", "#a3adb6", "#6d5648", "#59636d"] : ["#5f6d79", "#eef1f2", "#a98d7b", "#929ca6"];
	return svg(40, 40, `<path d="${shape(1)}" fill="${undercoat}" stroke="${lip}" stroke-opacity=".55" stroke-width=".8"/><path d="${shape(0.72, 0.9, 0.7)}" fill="${rust}"/><path d="${shape(0.66, 0.5, 0.1)}" fill="${steel}"/>`);
}

/** Eight by eight tiles, each a hair lighter or darker than the next. */
export function wall(night) {
	const next = random(night ? 5 : 3);
	const size = 48;
	const across = 8;
	const [base, grout, light, dark] = night ? ["#1d2b35", "#0d151b", "#fff", "#000"] : ["#d9eaec", "#b4cbd0", "#fff", "#0d4a5c"];
	let body = `<path fill="${grout}" d="M0 0H${size * across}V${size * across}H0Z"/>`;
	for (let y = 0; y < across; y += 1) {
		for (let x = 0; x < across; x += 1) {
			const tone = next();
			const at = `x="${x * size + 1}" y="${y * size + 1}" width="${size - 2}" height="${size - 2}" rx="2.5"`;
			body += `<rect ${at} fill="${base}"/><rect ${at} fill="${tone > 0.5 ? light : dark}" opacity="${f(Math.abs(tone - 0.5) * (night ? 0.6 : tone > 0.5 ? 4 : 1)) / 10}"/>`;
		}
	}
	body += `<path d="${Array.from({ length: across }, (_, i) => `M0 ${i * size + 2}H${size * across}`).join("")}" stroke="#fff" stroke-opacity="${night ? 0.07 : 0.65}"/>`;
	return svg(size * across, size * across, body);
}

const flame = "M50 14C54 27 71 33 71 53C71 66 62 74 50 74C38 74 29 66 29 53C29 44 33 38 39 33C40 38 42 41 46 42C50 36 52 26 50 14Z";
const heart = "M50 67C44 62 39 58 39 52.5C39 48.5 42 46 45 46C47.500 46 49 47.500 50 49.500C51 47.500 52.500 46 55 46C58 46 61 48.500 61 52.500C61 58 56 62 50 67Z".replaceAll(".500", ".5");
const pictures = {
	bad: (ink) => `<g fill="none" stroke="${ink}" stroke-linecap="round"><path stroke-width="8" d="M28 42H47M60 42H72"/><path stroke-width="5.5" d="M27 60C30.5 54.5 34 54.5 38 60S46 65.5 50 60S58 54.5 62 60S70 65.5 73 60"/></g>`,
	book: (ink) => `<path fill="${ink}" d="M48 32C41 27 30 26 20 28V70C30 68 41 69 48 74ZM52 32C59 27 70 26 80 28V70C70 68 59 69 52 74Z"/><path d="M27 38C33 37.500 38 38 42 40M27 47C33 46.500 38 47 42 49M27 56C33 55.500 38 56 42 58M73 38C67 37.500 62 38 58 40M73 47C67 46.500 62 47 58 49M73 56C67 55.500 62 56 58 58" fill="none" stroke="var(--disc)" stroke-width="3.200" stroke-linecap="round"/>`,
	fire: (ink) => `<path fill="${ink}" fill-rule="evenodd" d="${flame}${heart}"/><path d="M25 83C30 77.500 36 77.500 41.500 83S53 88.500 58.500 83S70 77.500 75 83" fill="none" stroke="${ink}" stroke-width="5.500" stroke-linecap="round"/>`,
	good: (ink) => `<path d="M26 53L43 69L75 33" fill="none" stroke="${ink}" stroke-width="12" stroke-linecap="square"/>`,
	steps: (ink) => `<g fill="${ink}"><path d="M35 22C43 20 47 28 45 38C44 44 43 47 43 50L30 52C29 46 26 42 26 35C26 28 29 23 35 22ZM30.500 56L43 54C44 62 42 67 37.500 67.500C33 68 31 64 30.500 56Z"/><path d="M63 34C55 33 52 41 54 50C55 56 57 59 57 62L70 63C71 57 74 53 74 46C74 39 70 35 63 34ZM57 66L69.500 67C69 75 67 79 62.500 78.500C58 78 56.500 74 57 66Z"/></g>`,
	tent: (ink) => `<path fill="${ink}" fill-rule="evenodd" d="M46 22L50 28L54 22L58 25L54 32L84 78H16L46 32L42 25ZM50 46L36 71H64Z"/>`,
	warn: (ink) => `<path d="M50 36V58" stroke="${ink}" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="72" r="5" fill="${ink}"/>`,
};

const colors = {
	day: { blue: "#123f96", green: "#08764a", ink: "#101418", red: "#cc1b1f", white: "#fff" },
	night: { blue: "#2559c4", green: "#0b7d50", ink: "#f4f7fa", red: "#e23a3c", white: "#fff" },
};
const face = { day: "#fff", night: "#10161d" };

/** kind: no (red ring and slash), must (blue disc), safe (green square), beware (triangle). */
export function symbol(kind, picture, mode) {
	const c = colors[mode];
	const draw = (ink, disc) => pictures[picture](ink).replaceAll("var(--disc)", disc).replaceAll(/(\.\d)00/g, "$1");
	const gloss = `<path d="M50 5A45 45 0 0 0 7 37C26 23 62 17 90 30A45 45 0 0 0 50 5Z" fill="#fff" opacity=".16"/>`;
	const shapes = {
		beware: `<path d="M50 8L95 88H5Z" fill="${face[mode]}" stroke="${c.red}" stroke-width="9" stroke-linejoin="round"/>${draw(c.ink)}`,
		must: `<circle cx="50" cy="50" r="48" fill="${c.white}"/><circle cx="50" cy="50" r="45" fill="${c.blue}"/>${draw(c.white, c.blue)}${gloss}`,
		no: `<circle cx="50" cy="50" r="48" fill="${face[mode]}"/>${draw(c.ink, face[mode])}<circle cx="50" cy="50" r="42" fill="none" stroke="${c.red}" stroke-width="11"/><path d="M20.500 20.500L79.500 79.500" stroke="${c.red}" stroke-width="10"/>`.replaceAll(".500", ".5"),
		safe: `<rect x="2" y="2" width="96" height="96" rx="9" fill="${c.white}"/><rect x="5" y="5" width="90" height="90" rx="6.5" fill="${c.green}"/>${draw(c.white, c.green)}<path d="M5 34C30 22 70 17 95 25V11.500A6.500 6.500 0 0 0 88.500 5H11.500A6.500 6.500 0 0 0 5 11.500Z" fill="#fff" opacity=".14"/>`.replaceAll(".500", ".5"),
	};
	return svg(100, 100, shapes[kind]);
}

export const symbols = { bad: ["no", "bad"], config: ["must", "book"], fire: ["must", "fire"], good: ["must", "good"], trips: ["no", "steps"], types: ["safe", "tent"], warn: ["beware", "warn"] };

import { dots, halftone } from "/__gallery/kits/print/halftone.mjs";
import { randomFrom } from "/__gallery/kits/print/verdicts.mjs";

const shapes = [
	"M-70 0a70 70 0 1 0 140 0a70 70 0 1 0-140 0Z",
	"M-78 38a78 78 0 0 1 156 0Z",
	"M-66-66H66V66H-66Z",
	"M0-80L78 62H-78Z",
	"M-76 76V-76A152 152 0 0 1 76 76Z",
	"M-74 0a74 74 0 1 0 148 0a74 74 0 1 0-148 0ZM-36 0a36 36 0 1 0 72 0a36 36 0 1 0-72 0Z",
	"M0 72C-96 14-70-62-30-62C-12-62 0-46 0-32C0-46 12-62 30-62C70-62 96 14 0 72Z",
	"M-80-52h160v30h-160ZM-80-10h160v30h-160ZM-80 32h160v30h-160Z",
	"M-82-24L-41-58L0-24L41-58L82-24V34L41 0L0 34L-41 0L-82 34Z",
	"M22-84C22-40-62-26-62 22a62 62 0 0 0 124 0C62-6 46-20 46-20S36-6 26-10C10-16 30-44 22-84Z",
];

let count = 0;

// Two shapes and a screen, picked and placed by the rule's name, so every rule has a print of its own.
export function emblem(name, mode) {
	count += 1;
	const random = randomFrom(name);
	const pick = (from) => Math.floor(random() * from);
	const first = pick(shapes.length);
	const second = (first + 1 + pick(shapes.length - 1)) % shapes.length;
	const lean = pick(4) * 90;
	const place = (x, y, size, turn) => `translate(${x} ${y}) rotate(${turn}) scale(${size})`;
	const coralAt = place(118 + pick(24), 112 + pick(20), 1.05 + random() * 0.2, first >= 8 || first === 6 ? 0 : lean);
	const blueX = 178 + pick(40);
	const blueY = 124 + pick(34);
	const blueAt = place(blueX, blueY, 1 + random() * 0.25, second >= 8 || second === 6 ? 0 : pick(4) * 90);
	const slope = random() * Math.PI * 2;
	const night = mode === "dark";
	const paper = "#f2f6fb";
	const ink = night ? "#172471" : "#2237ad";
	const coral = night ? "#ff7a66" : "#ff6652";
	const tone = (x, y) => 0.4 + ((x - blueX) * Math.cos(slope) + (y - blueY) * Math.sin(slope)) / 260;
	const screen = (color, amount) => dots(color, halftone({ angle: 45, box: [blueX - 110, blueY - 110, blueX + 110, blueY + 110], pitch: 8, tone: amount }), `clip-path="url(#print-blue-${count})"`);
	const rule = 'fill-rule="evenodd"';
	const under = night
		? `<path ${rule} fill="${paper}" transform="${coralAt}" d="${shapes[first]}"/><g clip-path="url(#print-coral-${count})"><path ${rule} fill="${paper}" transform="${blueAt}" d="${shapes[second]}"/>${screen(ink, tone)}</g><g mask="url(#print-outside-${count})">${screen(paper, tone)}</g>`
		: screen(ink, tone);
	const defs = `<defs><clipPath id="print-blue-${count}"><path clip-rule="evenodd" transform="${blueAt}" d="${shapes[second]}"/></clipPath><clipPath id="print-coral-${count}"><path clip-rule="evenodd" transform="${coralAt}" d="${shapes[first]}"/></clipPath><mask id="print-outside-${count}" maskUnits="userSpaceOnUse" x="-60" y="-60" width="440" height="380"><path fill="#fff" d="M-60-60h440v380H-60Z"/><path ${rule} transform="${coralAt}" d="${shapes[first]}"/></mask></defs>`;
	return `<svg viewBox="0 0 320 250">${defs}${under}</svg><svg viewBox="0 0 320 250"><path ${rule} fill="${coral}" transform="${coralAt}" d="${shapes[first]}"/></svg>`;
}

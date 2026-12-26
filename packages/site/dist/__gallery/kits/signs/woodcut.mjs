// The poster's cuts: Flint's flame as a two-color woodcut, a printer's fist, and the specks that wood leaves in ink. All seeded.
const f = (n) => Number(n.toFixed(1));

export function random(seed) {
	let state = seed;
	return () => {
		state = (state * 1664525 + 1013904223) % 4294967296;
		return state / 4294967296;
	};
}

const at = ([a, b, c, d], t) => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k]);

/** A gouge's mark: thin at its ends and thickest a little before its middle. */
export function gouge(points, width, peak = 0.45) {
	const steps = 14;
	const left = [];
	const right = [];
	for (let i = 0; i <= steps; i += 1) {
		const t = i / steps;
		const [x, y] = at(points, t);
		const [x2, y2] = at(points, Math.min(1, t + 0.01));
		const [x1, y1] = at(points, Math.max(0, t - 0.01));
		const length = Math.hypot(x2 - x1, y2 - y1) || 1;
		const swell = Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(peak))) ** 0.8;
		const half = (width * swell) / 2;
		left.push([x - ((y2 - y1) / length) * half, y + ((x2 - x1) / length) * half]);
		right.unshift([x + ((y2 - y1) / length) * half, y - ((x2 - x1) / length) * half]);
	}
	return `M${[...left, ...right].map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`;
}

const flame = "M104 6C118 44 172 66 172 128C172 172 141 200 101 200C60 200 30 171 30 129C30 100 44 82 62 66C66 82 73 91 85 94C101 76 110 44 104 6Z";
const heart = "M101 178C82 163 64 149 64 130C64 117 73 109 83 109C91 109 98 113 101 121C104 113 111 109 119 109C129 109 138 117 138 130C138 149 120 163 101 178Z";
const wave = "M14 226C26 213 38 213 50 226S74 239 86 226S110 213 122 226S146 239 158 226S182 213 190 222";

// Marks that follow the flame up from its base to its two tips.
const grain = [
	[[[46, 158], [34, 124], [44, 98], [58, 82]], 5.5],
	[[[60, 176], [44, 140], [52, 114], [64, 96]], 5],
	[[[156, 160], [170, 122], [146, 90], [122, 66]], 6.5],
	[[[143, 176], [164, 132], [138, 100], [114, 74]], 5.5],
	[[[150, 116], [142, 92], [122, 78], [111, 54]], 4],
	[[[74, 188], [66, 180], [58, 170], [55, 160]], 4],
	[[[128, 188], [138, 182], [146, 172], [150, 162]], 4],
	[[[92, 104], [104, 92], [111, 78], [110, 60]], 4.5],
];

const rays = () => {
	const next = random(7);
	const marks = [];
	for (let i = 0; i < 24; i += 1) {
		const angle = -Math.PI * (0.07 + (i / 23) * 0.86);
		const start = 112 + (i % 2) * 7 + next() * 3;
		const end = start + (i % 2 ? 13 : 26) + next() * 4;
		const [cx, cy] = [101, 132];
		const point = (r) => [cx + Math.cos(angle) * r * 0.94, cy + Math.sin(angle) * r * 1.2];
		marks.push(gouge([point(start), point(start + 6), point(end - 6), point(end)], i % 2 ? 3 : 4.6, 0.3));
	}
	return marks.join("");
};

/** ink: the lines, fire: the flame's color, love: the heart's. */
export function flameCut({ fire, ink, love, paper, withRays = false }) {
	const box = withRays ? "-32 -36 266 282" : "4 0 196 246";
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><path d="${flame}" fill="${fire}" transform="translate(5 3)"/><path d="${heart}" fill="${paper}" stroke="${paper}" stroke-width="13"/><path d="${heart}" fill="${love}" transform="translate(-3 2)"/><path d="${flame}${heart}" fill="none" stroke="${ink}" stroke-width="6.5" stroke-linejoin="round"/><path fill="${ink}" d="${grain.map(([points, width]) => gouge(points, width)).join("")}${withRays ? rays() : ""}"/><path d="${wave}" fill="none" stroke="${ink}" stroke-width="13" stroke-linecap="round"/></svg>\n`;
}

/** A pointing hand in one ink. Its lines are cut out, so whatever is behind shows through. */
export function fist() {
	const solid = [
		// The cuff, in three bands
		"M0 25H13V101H0Z", "M18 21H25V105H18Z", "M30 23L52 26V101L30 103Z",
		// The back of the hand, running out into the first finger, and the heel of the hand
		"M57 29C70 24 80 15 92 10C103 5 119 6 134 9C142 11 144 20 136 22C128 24 121 24 116 27C140 28 176 27 202 30C216 32 216 48 202 49C178 51 154 51 134 51C146 53 149 66 139 70C147 74 147 86 136 88C141 94 136 104 125 104C104 107 84 106 74 102C67 99 62 98 57 98Z",
	];
	const lines = [
		// Under the thumb
		"M116 27C107 30 101 33 97 40",
		// Between the curled fingers, and the ends they curl back to
		"M134 51C120 50 110 50 103 54C97 58 98 66 104 68", "M139 70C126 71 114 71 104 68C97 71 97 81 104 85", "M136 88C124 89 113 88 104 85C99 88 99 96 105 100",
	];
	const nails = "M203 35C209 36 209 43 203 44C200 42 200 37 203 35ZM131 12C137 13 138 17 134 19C130 19 128 14 131 12Z";
	const shading = [
		[[[66, 36], [78, 31], [84, 24], [94, 18]], 3.4], [[[66, 46], [80, 41], [86, 36], [92, 31]], 3], [[[66, 90], [74, 93], [82, 96], [92, 97]], 3],
		[[[66, 80], [74, 83], [80, 86], [88, 87]], 2.6], [[[128, 43], [150, 45], [172, 45], [192, 43]], 2.6], [[[112, 62], [120, 64], [128, 64], [136, 62]], 2.4],
		[[[112, 80], [120, 81], [127, 81], [135, 79]], 2.4], [[[112, 97], [118, 98], [124, 98], [131, 96]], 2.2], [[[36, 32], [42, 33], [44, 34], [48, 34]], 2.4], [[[36, 95], [42, 95], [44, 94], [48, 94]], 2.4],
	];
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 214 110"><mask id="f"><path fill="#fff" d="${solid.join("")}"/><g fill="none" stroke="#000" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="${lines.join("")}"/><path stroke-width="2.2" d="${nails}"/></g><path d="${shading.map(([points, width]) => gouge(points, width)).join("")}"/></mask><path mask="url(#f)" d="M0 0H214V110H0Z"/></svg>\n`;
}

/** Everything but the specks, for a mask. */
export function specks(size = 420, count = 300) {
	const next = random(23);
	let holes = "";
	for (let i = 0; i < count; i += 1) {
		const [x, y] = [next() * size, next() * size];
		const radius = 0.35 + next() ** 5 * 1.9;
		const sides = 5;
		const points = Array.from({ length: sides }, (_, k) => {
			const angle = -(k / sides) * Math.PI * 2;
			const r = radius * (0.6 + next() * 0.8);
			return `${f(Math.min(size, Math.max(0, x + Math.cos(angle) * r * 1.7)))} ${f(Math.min(size, Math.max(0, y + Math.sin(angle) * r)))}`;
		});
		holes += `M${points.join("L")}Z`;
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><path fill-rule="evenodd" d="M0 0H${size}V${size}H0Z${holes}"/></svg>\n`;
}

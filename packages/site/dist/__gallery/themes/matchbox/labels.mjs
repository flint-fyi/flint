// Every plugin's matchbox label, drawn from flat shapes. Each uses three inks on white paper.
// The whole sheet is printed twice: bright grounds with navy lettering for the day, and deep ones with white lettering for the night.
const both = (day, night) => `light-dark(${day}, ${night})`;
export const inks = {
	green: "#2f7d55",
	navy: "#1c2748",
	paper: "#fdfcf8",
	pink: "#f4a99b",
	red: "#cf3423",
	sky: "#8cc7d6",
	teal: "#0f6d75",
	yellow: "#f5b91f",
};

export const flame = "M89.2 38.300C89.200 11.500 67.700 5.300 67.700 5.300S67.700 27.100 51.800 38.300C29.500 53.900 16.100 66.100 18.200 90.100C20.500 116.800 42.400 136.500 69.400 136.300C96.200 136.100 117.900 116.600 119.800 90.100C121.800 63.500 104.800 50.700 104.800 50.700S96.300 66 89.200 64C80.500 61.400 89.200 52.400 89.200 38.300Z";
export const heart = "M97 95.500C96.500 121 69.600 130.500 69.600 130.500S41.500 120 41.500 95.500C41.500 88.600 45.600 84.500 51.600 83.500C59.200 82.200 69.600 90.500 69.600 90.500S79.700 82.700 86.900 83.500C92.800 84.200 97.100 89.500 97 95.500Z";
export const squiggle = "M9 153.300L33.200 138.300L57.400 153.300L81.600 138.300L105.800 153.300L130 138.300";

const star = (x, y, size, color) => `<path fill="${color}" d="M${x} ${y - size}Q${x + size * 0.18} ${y - size * 0.18} ${x + size} ${y}Q${x + size * 0.18} ${y + size * 0.18} ${x} ${y + size}Q${x - size * 0.18} ${y + size * 0.18} ${x - size} ${y}Q${x - size * 0.18} ${y - size * 0.18} ${x} ${y - size}Z"/>`;

// Pictures fill a 100 by 100 square. m and n are the label's inks, k its darkest, p its paper.
const pictures = {
	astro: ({ k, m, n, p }) => `${star(16, 20, 9, p)}${star(84, 78, 11, p)}${star(80, 14, 5, p)}<circle cx="50" cy="50" r="28" fill="${m}"/><path fill="${n}" d="M24 40a28 28 0 0 0-1.500 6h55a28 28 0 0 0-1.500-6ZM27 66a28 28 0 0 1-3-6h52a28 28 0 0 1-3 6Z"/><g transform="rotate(-18 50 50)"><path d="M23 44C-4 50-2 62 50 62S104 50 77 44" fill="none" stroke="${k}" stroke-width="6" stroke-linecap="round"/></g>`,
	browser: ({ k, m, n, p }) => `<path fill="${k}" d="M14 6h72v82H14Z"/><path fill="${n}" d="M21 13h26v30H21ZM53 13h26v30H53ZM21 49h26v32H21ZM53 49h26v32H53Z"/><circle cx="67" cy="29" r="9" fill="${p}"/><path fill="${m}" d="M14 6h32C46 36 34 56 14 62ZM86 6H54C54 36 66 56 86 62Z"/><path fill="${p}" d="M8 88h84v7H8Z"/>`,
	changesets: ({ k, m, n, p }) => `<rect x="12" y="16" width="46" height="66" rx="5" fill="${n}" transform="rotate(-12 35 49)"/><path d="M24 49h18" transform="rotate(-12 35 49)" stroke="${k}" stroke-width="8"/><rect x="42" y="18" width="46" height="66" rx="5" fill="${m}" transform="rotate(9 65 51)" stroke="${p}" stroke-width="3"/><path d="M54 51h22M65 40v22" transform="rotate(9 65 51)" stroke="${p}" stroke-width="8"/>`,
	css: ({ k, m, n, p }) => `<path d="M8 84C26 70 34 96 52 84S78 72 92 82" fill="none" stroke="${n}" stroke-width="12" stroke-linecap="round"/><g transform="rotate(38 50 50)"><path fill="${k}" d="M45-6h10l3 40H42Z"/><path fill="${p}" d="M40 34h20v13H40Z"/><path fill="${m}" d="M40 47h20c5 16-2 24-10 36C42 71 35 63 40 47Z"/></g>`,
	flint: ({ k, m, n, p }) => `<g transform="translate(5 -1) scale(.64)"><path d="${squiggle}" fill="none" stroke="${k}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path fill="${m}" d="${flame}"/><path fill="${p ?? n}" d="${heart}"/></g>`,
	json: ({ k, m, n, p }) => `<g transform="rotate(32 50 50)"><path fill="${k}" d="M44 40h12v54H44ZM56 66h14v10H56ZM56 82h18v10H56Z"/><circle cx="50" cy="26" r="24" fill="${m}"/><circle cx="50" cy="20" r="9" fill="${p}"/></g>${star(16, 74, 8, n)}${star(86, 40, 7, n)}`,
	jsx: ({ k, m, n, p }) => `<path d="M26 10L66 94M74 10L34 94" stroke="${k}" stroke-width="6" stroke-linecap="round"/><path fill="${m}" d="M25 6L44 46L-2 40Z"/><path fill="${n}" d="M75 6L56 46L102 40Z"/><circle cx="26" cy="9" r="5" fill="${p}"/><circle cx="74" cy="9" r="5" fill="${p}"/>`,
	md: ({ k, m, n, p }) => `<path fill="${k}" d="M37 0h26v16H37Z"/><path fill="${m}" d="M36 18h28l14 28L50 88L22 46Z"/><path d="M50 88V50" stroke="${p}" stroke-width="4"/><circle cx="50" cy="46" r="7" fill="${p}"/><path d="M14 94h72" stroke="${n}" stroke-width="7" stroke-linecap="round"/>`,
	next: ({ k, m, n, p }) => `<path fill="${k}" d="M45 6h10v90H45Z"/><path fill="${m}" d="M14 14h58l18 14l-18 14H14Z"/><path fill="${n}" d="M22 48h46l16 12l-16 12H22Z"/><path d="M26 28h36" stroke="${p}" stroke-width="5"/><path d="M34 60h24" stroke="${k}" stroke-width="5"/>`,
	node: ({ k, m, n, p }) => `<path d="M-6 34Q20 52 27 24M73 24Q80 52 106 34M-6 62Q22 74 33 46M67 46Q78 74 106 62" fill="none" stroke="${n}" stroke-width="3"/><path fill="${k}" d="M45 6h10v90H45Z"/><path fill="${m}" d="M16 24h68v9H16ZM24 46h52v9H24Z"/><path fill="${p}" d="M22 13h9v11h-9ZM69 13h9v11h-9ZM30 35h8v11h-8ZM62 35h8v11h-8Z"/>`,
	nuxt: ({ k, m, n, p }) => `<path fill="${n}" d="M56 10C70-2 90 2 96 18C80 26 64 24 56 10Z"/><path d="M50 26C50 16 54 12 60 11" fill="none" stroke="${k}" stroke-width="6" stroke-linecap="round"/><path fill="${m}" d="M22 46h56C80 74 62 88 50 97C38 88 20 74 22 46Z"/><path fill="${k}" d="M14 50C12 30 30 22 50 22S88 30 86 50Z"/><path d="M22 40h56M34 30v18M50 24v24M66 30v18" stroke="${n}" stroke-width="2.500"/><path d="M34 58C34 68 38 74 42 78" fill="none" stroke="${p}" stroke-width="5" stroke-linecap="round"/>`,
	"package-json": ({ k, m, n, p }) => `<path fill="${m}" d="M10 34h80v58H10Z"/><path fill="${n}" d="M10 34h80v14H10Z"/><path fill="${p}" d="M44 34h12v58H44ZM10 60h80v9H10Z"/><path d="M50 32C34 34 20 28 24 16S46 14 50 32C54 14 72 4 76 16S66 34 50 32Z" fill="none" stroke="${k}" stroke-width="6.500" stroke-linejoin="round"/>`,
	react: ({ k, m, n, p }) => `<path d="M50 6v10M22 14l6 9M78 14l-6 9M4 36l10 4M96 36l-10 4" stroke="${n}" stroke-width="6" stroke-linecap="round"/><path fill="${k}" d="M43 24h14v14H43Z"/><path fill="${m}" d="M14 76a36 40 0 0 1 72 0Z"/><path d="M26 68c0-12 6-20 14-23" fill="none" stroke="${p}" stroke-width="5" stroke-linecap="round"/><rect x="6" y="78" width="88" height="13" rx="6.500" fill="${k}"/>`,
	solid: ({ k, m, n }) => `<path fill="${n}" d="M50 4L92 27L50 50L8 27Z"/><path fill="${m}" d="M8 27L50 50V97L8 74Z"/><path fill="${k}" d="M92 27L50 50V97L92 74Z"/>`,
	spelling: ({ k, m, n, p }) => `<g transform="rotate(40 50 44)"><path fill="${n}" d="M40-14h20v14H40Z"/><path fill="${k}" d="M40 0h20v8H40Z"/><path fill="${m}" d="M40 8h20v54H40Z"/><path fill="${p}" d="M40 62h20L50 86Z"/><path fill="${k}" d="M46.500 78h7L50 86Z"/><path d="M50 10v50" stroke="${n}" stroke-width="3"/></g><path d="M8 92l10-7l10 7l10-7l10 7l10-7l10 7l10-7l10 7" fill="none" stroke="${k}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
	svelte: ({ k, m, n, p }) => `<path d="M50 58V28" stroke="${n}" stroke-width="5"/><path fill="${n}" d="M50 54C52 38 64 32 76 34C74 48 64 56 50 54Z"/><path fill="${m}" d="M34 4L43 12L50 2L57 12L66 4C70 24 60 34 50 34S30 24 34 4Z"/><path fill="${k}" d="M39 54h22l-6 13c9 9 7 21 2 30H43c-5-9-7-21 2-30Z"/><path d="M42 84h16" stroke="${p}" stroke-width="4"/>`,
	ts: ({ k, m, n, p }) => `<path fill="${m}" fill-rule="evenodd" d="M12 4L94 86H12ZM30 48V68H50Z"/><path d="M12 22h8M12 36h11M12 50h8M12 64h11M12 78h8" stroke="${p}" stroke-width="3.500"/><path fill="${k}" d="M6 88h88v8H6Z"/><circle cx="74" cy="24" r="14" fill="${n}"/>`,
	vitest: ({ k, m, n, p }) => `<path fill="${p}" d="M39 10h22v28l25 46c4 7 0 12-6 12H20c-6 0-10-5-6-12l25-46Z"/><path fill="${m}" d="M29 56h42l15 28c4 7 0 12-6 12H20c-6 0-10-5-6-12Z"/><circle cx="40" cy="76" r="7" fill="${n}"/><circle cx="60" cy="68" r="5" fill="${n}"/><circle cx="62" cy="86" r="4" fill="${p}"/><path fill="${k}" d="M34 4h32v9H34Z"/>`,
	vue: ({ k, m, n, p }) => `<path d="M50 4v14M26 9l6 13M74 9l-6 13M7 24l10 10M93 24l-10 10" stroke="${k}" stroke-width="7" stroke-linecap="round"/><path fill="${p}" d="M0 56Q50 6 100 56Q50 102 0 56Z"/><circle cx="50" cy="55" r="22" fill="${m}"/><circle cx="50" cy="55" r="11" fill="${k}"/><circle cx="57" cy="48" r="5" fill="${n}"/>`,
	yaml: ({ k, m, n, p }) => `<circle cx="28" cy="24" r="14" fill="${n}"/><path fill="${m}" d="M4 95V76H27V57H50V38H73V19H96V95Z"/><path fill="${p}" d="M4 76h23v5H4ZM27 57h23v5H27ZM50 38h23v5H50ZM73 19h23v5H73Z"/><path d="M85 19V-8" stroke="${k}" stroke-width="5"/><path fill="${k}" d="M85-10L62-2L85 6Z"/>`,
};

const { green, navy, paper, pink, red, sky, teal, yellow } = inks;

// What a label is printed on. The same pairs are in theme.css as --ground-red and so on.
export const grounds = {
	green: both("#7fcd8e", "#2a7049"),
	navy: both("#a9b6f2", "#24315c"),
	paper: both(paper, "#3b4859"),
	pink: both("#f9b0ae", "#94445a"),
	red: both("#ff7459", "#bb2e1f"),
	sky: both("#7fc6ee", "#235f86"),
	teal: both("#55c5be", "#0f6d75"),
	yellow: both("#f9c02c", "#a65a00"),
};
export const seconds = {
	green: both("#98d9a4", "#357a53"),
	navy: both("#bcc7f7", "#303e6d"),
	red: both("#ff8b72", "#c73d2d"),
	sky: both("#9dd5f4", "#2c6a92"),
	teal: both("#74d2cc", "#1b7a82"),
	yellow: both("#fcd163", "#b36508"),
};
// What the pictures are drawn in. Navy and red come up lighter at night, so they still show.
export const marks = {
	green: both(green, "#8fd0a0"),
	navy: both(navy, "#a5d6e2"),
	red: both(red, "#f2694e"),
};
export const lettering = both(navy, paper);
const { green: leaf, navy: dark, red: flare } = marks;

// ground: what most of the label is printed in, with rays or stripes in a tint of it. frame: how those are laid out.
export const plugins = {
	astro: { frame: "circle", ground: "navy", inside: both("#ff8b72", "#8f2a3c"), k: both(navy, yellow), m: pink, n: both(red, "#d8543f"), name: "Astro", rules: 2 },
	browser: { foot: true, frame: "plain", ground: "yellow", k: dark, m: flare, n: teal, name: "Browser", rules: 17 },
	changesets: { foot: true, frame: "stripes", ground: "teal", k: navy, m: navy, n: yellow, name: "Changesets", rules: 3 },
	css: { foot: true, frame: "circle", ground: "pink", inside: both(paper, "#4a2036"), k: dark, m: flare, n: pink, name: "CSS", rules: 1 },
	flint: { frame: "rays", ground: "yellow", k: both(navy, paper), m: both(red, "#ff8a5f"), n: paper, name: "Flint", rules: 14 },
	json: { foot: true, frame: "plain", ground: "red", k: dark, m: yellow, n: paper, name: "JSON", p: both(paper, navy), rules: 3 },
	jsx: { frame: "rays", ground: "sky", k: dark, m: flare, n: yellow, name: "JSX", rules: 43 },
	md: { frame: "circle", ground: "teal", inside: both(yellow, "#0a3f4a"), k: dark, m: both(teal, yellow), n: dark, name: "Markdown", p: both(paper, navy), rules: 16 },
	next: { frame: "plain", ground: "paper", k: dark, m: flare, n: both(sky, "#2c6a92"), name: "Next" },
	node: { foot: true, frame: "stripes", ground: "green", k: dark, m: yellow, n: paper, name: "Node", rules: 11 },
	nuxt: { frame: "circle", ground: "yellow", inside: both(paper, "#5c2a08"), k: both(navy, "#e39a62"), m: yellow, n: leaf, name: "Nuxt" },
	"package-json": { frame: "rays", ground: "navy", k: both(navy, yellow), m: both(red, "#d8543f"), n: pink, name: "PackageJSON", rules: 93 },
	react: { foot: true, frame: "plain", ground: "teal", k: dark, m: yellow, n: paper, name: "React" },
	solid: { foot: true, frame: "stripes", ground: "red", k: navy, m: yellow, n: paper, name: "SolidJS" },
	spelling: { foot: true, frame: "circle", ground: "red", inside: both(paper, "#5a1220"), k: dark, m: yellow, n: flare, name: "Spelling", rules: 1 },
	svelte: { frame: "plain", ground: "pink", k: dark, m: both(red, "#ff8a72"), n: leaf, name: "Svelte", rules: 1 },
	ts: { frame: "rays", ground: "red", k: dark, m: yellow, n: paper, name: "TypeScript", rules: 302 },
	vitest: { frame: "circle", ground: "green", inside: both(yellow, "#173f2f"), k: dark, m: flare, n: yellow, name: "Vitest", rules: 14 },
	vue: { foot: true, frame: "rays", ground: "teal", k: navy, m: red, n: paper, name: "Vue", rules: 1 },
	yaml: { foot: true, frame: "stripes", ground: "sky", k: dark, m: flare, n: yellow, name: "YAML", rules: 10 },
};

function backdrop({ foot, frame, ground, inside }) {
	const second = seconds[ground];
	const middle = foot ? 92 : 112;
	if (frame === "rays") {
		let rays = "";
		for (let index = 0; index < 12; index += 1) {
			const from = (index * 30 * Math.PI) / 180;
			const to = from + (15 * Math.PI) / 180;
			const at = (angle) => `${(75 + Math.sin(angle) * 150).toFixed(1)} ${(middle - Math.cos(angle) * 150).toFixed(1)}`;
			rays += `M75 ${middle}L${at(from)}L${at(to)}Z`;
		}
		return `<path fill="${second}" d="${rays}"/>`;
	}
	if (frame === "stripes") {
		return `<path fill="${second}" d="${[0, 1, 2, 3, 4, 5].map((index) => `M6 ${(foot ? 12 : 58) + index * 22}H144v11H6Z`).join("")}"/>`;
	}
	return frame === "circle" ? `<circle cx="75" cy="${middle}" r="56" fill="${inside}"/>` : `<path fill="none" d="M0 0" stroke="none"/>`;
}

let count = 0;
export function label(id, { decorative = true } = {}) {
	const plugin = plugins[id];
	const { foot, frame, name, rules } = plugin;
	const ground = grounds[plugin.ground];
	count += 1;
	const clip = `label-${count}`;
	const size = Math.min(36, 220 / name.length + (name.length > 9 ? 2.5 : 0)).toFixed(1);
	const picture = pictures[id]({ p: paper, ...plugin });
	const scale = frame === "circle" ? 0.78 : 0.96;
	const offset = 50 * scale;
	const middle = foot ? 92 : 112;
	const amount = rules === undefined ? "" : `${rules} ${rules === 1 ? "rule" : "rules"}`;
	return `<svg class="label" viewBox="0 0 150 200" ${decorative ? 'aria-hidden="true"' : `role="img" aria-label="${name}"`}><clipPath id="${clip}"><path d="M6 6H144V194H6Z"/></clipPath><path fill="${paper}" d="M0 0H150V200H0Z"/><path fill="${ground}" d="M6 6H144V194H6Z"/><g clip-path="url(#${clip})">${backdrop(plugin)}</g><path fill="none" stroke="${lettering}" stroke-width="1.600" d="M11 11H139V189H11Z"/><text class="label-name" x="75" y="${foot ? 175 : 45}" font-size="${size}" text-anchor="middle" fill="${lettering}">${name}</text><g transform="translate(${75 - offset} ${middle - offset}) scale(${scale})">${picture}</g>${amount ? `<text class="label-count" x="75" y="${foot ? 29 : 183}" font-size="14" text-anchor="middle" fill="${lettering}">${amount}</text>` : `<path d="M60 ${foot ? 24 : 178}h30" stroke="${lettering}" stroke-width="2.500"/>`}</svg>`;
}

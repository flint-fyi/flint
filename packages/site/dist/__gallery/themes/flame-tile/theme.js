import { refine, rulePage } from "/__gallery/kits/refined/kit.mjs";

// Each plugin's flame and outline colors, copied from the site's own plugin data.
const colors = {
	astro: ["#D83333", "#17191E"],
	browser: ["#E85D0D", "#031E4C"],
	changesets: ["#0088CC", "#001B33"],
	css: ["#66309A", "#031E4C"],
	flint: ["#F2BF80", "#886035"],
	json: ["#636363", "#000080"],
	jsx: ["#61DBFB", "#1F80A3"],
	md: ["#ffffff", "#343A40"],
	next: ["#404040", "#000000"],
	node: ["#3C873A", "#303030"],
	nuxt: ["#34495E", "#020618"],
	"package-json": ["#F98717", "#333333"],
	react: ["#0A7EA5", "#23272F"],
	solid: ["#90C3E8", "#222222"],
	spelling: ["#B51A00", "#010100"],
	svelte: ["#FF3E00", "#4A4A55"],
	ts: ["#2D78C7", "#235A97"],
	vitest: ["#729B1B", "#516E11"],
	vue: ["#3FB984", "#31475E"],
	yaml: ["#CC1718", "#008000"],
};

const squiggle = "M14 169.3 35.8 152.3 57.6 169.3 79.4 152.3 101.2 169.3 123 152.3";
const flame =
	"M89.25 38.27C89.25 11.47 67.71 5.31 67.71 5.31S67.71 27.12 51.78 38.27C29.49 53.86 16.15 66.09 18.18 90.07 20.45 116.84 42.41 136.53 69.43 136.3 96.21 136.08 117.88 116.62 119.82 90.07 121.77 63.52 104.75 50.68 104.75 50.68S96.32 66.02 89.25 63.96C80.53 61.41 89.25 52.4 89.25 38.27Z";
const heart =
	"M98.98 93.54C98.52 121.1 69.66 132.31 69.66 132.31S38.98 120.16 38.98 93.54C38.98 86.07 43.46 81.57 49.97 80.46 58.21 79.06 69.66 87.69 69.66 87.69S80.66 79.53 88.44 80.46C94.88 81.23 99.09 87 98.98 93.54Z";

const brightness = (color) => {
	const [red, green, blue] = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255);
	return 0.3 * red + 0.59 * green + 0.11 * blue;
};

// The plugin's color fills the tile, and the flame is cream, or dark on the pale ones.
function tile([background, outline]) {
	const drawn = brightness(background) > 0.6 ? outline : "#fff8f0";
	const element = document.createElement("span");
	element.className = "plugin-tile not-content";
	element.style.background = background;
	element.setAttribute("aria-hidden", "true");
	element.innerHTML = `<svg viewBox="0 0 137 184" fill="none"><path d="${squiggle}" stroke="${drawn}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${flame}" fill="${drawn}"/><path d="${heart}" fill="${background}"/></svg>`;
	return element;
}

const pluginOf = (href) => /\/rules\/([^/]+)\/$/.exec(href)?.[1];

function redrawPluginLogos() {
	for (const logo of document.querySelectorAll('svg[class*="_coloredLogo_"]')) {
		const link = logo.closest('[class*="_pluginCard_"]')?.querySelector('a[href^="/rules/"]');
		const found = colors[pluginOf(link?.getAttribute("href") ?? globalThis.gallery.pagePath)];
		if (found) {
			logo.replaceWith(tile(found));
		}
	}
}

function titleTile() {
	const page = rulePage();
	const link = page?.details.querySelector('a[href^="/rules/"]:not(.flint-preset)');
	const found = link && colors[pluginOf(link.getAttribute("href"))];
	if (!found) {
		return;
	}
	const wrapper = document.createElement("div");
	wrapper.className = "rule-title";
	const name = document.createElement("a");
	name.className = "plugin-name";
	name.href = link.href;
	name.textContent = `${link.textContent} plugin`;
	page.title.before(wrapper);
	wrapper.append(tile(found), name, page.title);
}

refine(redrawPluginLogos, titleTile);

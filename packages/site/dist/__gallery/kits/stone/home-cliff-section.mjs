// Run from the gallery folder: node kits/stone/home-cliff-section.mjs
import { pieces, source, write } from "./home.mjs";

const bed = (name, body) => `<div class="bed" data-bed="${name}"><div class="face">${body}</div></div>`;
write(
	"cliff-section",
	source
		.replace(pieces.hero, () => `<div class="hero">${bed("chalk", pieces.headline)}${bed("green", `<div class="start">${pieces.tagline}<div class="doors">${pieces.install}${pieces.actions}</div>${pieces.art}</div>`)}</div>`)
		.replace(pieces.tryIt, () => bed("red", pieces.tryIt))
		.replace(pieces.pack, () => bed("clay", pieces.pack))
		.replace(pieces.rules, () => bed("shale", pieces.rules))
		.replace(pieces.gather, () => bed("oil", pieces.gather))
		.replace(pieces.sponsors, () => bed("beach", pieces.sponsors))
		.replace('<footer class="sl-flex"', '<footer class="sl-flex sea"'),
);

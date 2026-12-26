// Run from the gallery folder: node kits/stone/home-chalk-seam.mjs
import { pieces, source, write } from "./home.mjs";

write(
	"chalk-seam",
	source
		.replace(
			pieces.hero,
			() => `<div class="hero"><div class="copy">${pieces.headline}<div class="start">${pieces.tagline}<div class="doors">${pieces.install}${pieces.actions}</div></div></div><div class="cliff" data-glint>${pieces.art}</div></div>`,
		),
);

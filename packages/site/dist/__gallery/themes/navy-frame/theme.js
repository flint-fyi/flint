import { refine, rulePage, sectionLinks } from "/__gallery/kits/refined/kit.mjs";

// The summary and the plugin join the title in the navy band.
function fillBand() {
	const page = rulePage();
	if (page) {
		page.title.after(...[page.lede, page.details].filter(Boolean));
	}
}

refine(sectionLinks, fillBand);

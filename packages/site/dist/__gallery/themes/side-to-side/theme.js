import "../../kits/product/kit.mjs";

// Puts each section of a page in its own band, from one large heading to the next.
const content = document.querySelector(".sl-markdown-content");
if (content && !document.documentElement.hasAttribute("data-has-hero")) {
	let band;
	for (const child of [...content.childNodes]) {
		if (child.matches?.(".sl-heading-wrapper.level-h2")) {
			band = document.createElement("section");
			band.className = "k-band";
			child.before(band);
		}
		band?.append(child);
	}
}
document.documentElement.dataset.readySideToSide = "";

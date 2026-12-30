// The site's own menu is a popover on narrow screens and a fixed sidebar on wide ones. Here it's a popover on both.
const pane = document.getElementById("starlight__sidebar");
if (pane) {
	// It takes the popover away on wide screens when it starts.
	await customElements.whenDefined("sl-sidebar-pane");
	const keep = () => {
		pane.popover = "auto";
	};
	keep();
	matchMedia("(min-width: 50em)").addEventListener("change", () => queueMicrotask(keep));
}

import("../../kits/product/kit.mjs");

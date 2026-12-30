// The site's own menu is a popover on narrow screens and a fixed sidebar on wide ones. Here it's a popover on both.
const pane = document.getElementById("starlight__sidebar");
if (pane) {
	// The site takes the popover away on wide screens when it starts.
	const keep = () => {
		pane.popover = "auto";
	};
	customElements.whenDefined("sl-sidebar-pane").then(() => {
		keep();
		matchMedia("(min-width: 50em)").addEventListener("change", () => queueMicrotask(keep));
	});
}

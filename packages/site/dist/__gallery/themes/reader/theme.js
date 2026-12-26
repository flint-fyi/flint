import { element, filterRules, start } from "../../kits/docs/kit.js";

const root = document.documentElement;
const key = "flint-sidebar";
const wide = matchMedia("(width >= 78rem)");

/** The button that unfolds the sidebar. Where there's room for it beside the text, it stays open from page to page. */
function addFold() {
	const content = document.querySelector("#starlight__sidebar .sidebar-content");
	if (!content) {
		return;
	}
	const button = element("button", { className: "unfold", type: "button" });
	button.innerHTML =
		'<svg aria-hidden="true" fill="none" height="20" stroke="currentColor" stroke-width="1.5" viewBox="0 0 20 20" width="20"><rect height="13" rx="2" width="16" x="2" y="3.5"/><path d="M7.5 3.5v13"/><path d="m12.5 7.5 2.5 2.5-2.5 2.5"/></svg>';
	function set(open) {
		root.dataset.sidebar = open ? "open" : "folded";
		button.ariaExpanded = String(open);
		button.ariaLabel = button.title = open ? "Fold the sidebar" : "Unfold the sidebar";
	}
	set(wide.matches && sessionStorage.getItem(key) === "open");
	button.setAttribute("aria-controls", "starlight__sidebar");
	button.addEventListener("click", () => {
		set(root.dataset.sidebar !== "open");
		sessionStorage.setItem(key, root.dataset.sidebar);
	});
	const foldOverText = (event) => {
		if (root.dataset.sidebar === "open" && !wide.matches && (event.key === "Escape" || (event.type === "pointerdown" && !content.contains(event.target)))) {
			set(false);
		}
	};
	addEventListener("keydown", foldOverText);
	addEventListener("pointerdown", foldOverText);
	content.prepend(button);
}

start(() => {
	addFold();
	filterRules();
});

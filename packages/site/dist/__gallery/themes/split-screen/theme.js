import { keepMenu, linkNeighbors, make, openExamples, refine, root, underlineReports, writeMessages } from "../../kits/blueprint/kit.js";

const halves = matchMedia("(width >= 62.5rem)");

// The title, and a rule's description and facts, are in the left half while there are two, and back in the page when there's one.
function splitTitle() {
	const sidebar = document.querySelector(".right-sidebar");
	const heading = document.querySelector(".content-panel h1#_top");
	if (!sidebar || !heading) {
		return;
	}
	const parts = [heading, ...document.querySelectorAll(".sl-markdown-content > .lede, .sl-markdown-content > .details")].map((element) => ({ element, home: element.parentElement, next: document.createComment("") }));
	for (const { element, next } of parts) {
		element.before(next);
	}
	const title = make("div", { className: "s-title" });
	const place = () => {
		if (halves.matches) {
			title.append(...parts.map(({ element }) => element));
			sidebar.prepend(title);
		} else {
			for (const { element, next } of parts) {
				next.after(element);
			}
			title.remove();
		}
	};
	place();
	halves.addEventListener("change", place);
}

try {
	refine(openExamples, splitTitle);
} finally {
	root.dataset.split = "";
}
keepMenu();
linkNeighbors();
underlineReports().then(writeMessages);

// The left half says which section of the homepage is on the right.
const links = [...document.querySelectorAll(".s-sections a")];
if (links.length > 0) {
	const seen = new Set();
	const observer = new IntersectionObserver(
		(entries) => {
			for (const { isIntersecting, target } of entries) {
				if (isIntersecting) {
					seen.add(target.id);
				} else {
					seen.delete(target.id);
				}
			}
			const current = links.find(({ hash }) => seen.has(hash.slice(1)));
			if (current) {
				for (const link of links) {
					link.toggleAttribute("aria-current", false);
				}
				current.setAttribute("aria-current", "true");
			}
		},
		{ rootMargin: "-35% 0px -60%" },
	);
	for (const { hash } of links) {
		observer.observe(document.querySelector(hash));
	}
}

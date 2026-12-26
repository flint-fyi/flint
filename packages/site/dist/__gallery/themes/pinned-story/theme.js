import { element, fixes, isHome, markReports, packageManagers, rule, tabList } from "../../kits/demo/kit.js";

const root = document.documentElement;

function tellStory() {
	const story = document.querySelector(".s-story");
	const panes = [...story.querySelectorAll(".s-pane")];
	const links = [...story.querySelectorAll(".s-nav a")];
	const show = (at) => {
		for (const [index, pane] of panes.entries()) {
			pane.toggleAttribute("data-on", index === at);
			if (index === at) {
				links[index].setAttribute("aria-current", "step");
			} else {
				links[index].removeAttribute("aria-current");
			}
		}
	};
	show(0);
	story.dataset.ready = "";
	const words = [...story.querySelectorAll(".s-words")];
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					show(words.indexOf(entry.target));
				}
			}
		},
		{ rootMargin: "-50% 0px -49% 0px" },
	);
	for (const each of words) {
		observer.observe(each);
	}
	packageManagers(story);
	tabList(story.querySelector(".s-tabs"));
	fixes(story.querySelector("[data-fixes]"));
}

// Moves the whole Examples section beside the text while there's room for it, and puts it back when there isn't.
function pinExamples() {
	const start = document.querySelector("#examples")?.closest(".sl-heading-wrapper");
	const sidebar = document.querySelector(".right-sidebar");
	if (!start || !sidebar) {
		return;
	}
	const section = [start];
	for (let next = start.nextElementSibling; next && !next.matches(".level-h2"); next = next.nextElementSibling) {
		section.push(next);
	}
	const place = document.createComment("examples");
	start.before(place);
	const pinned = element("div", { className: "s-pinned sl-markdown-content" });
	const wide = matchMedia("(width >= 72rem)");
	const arrange = () => {
		root.toggleAttribute("data-pinned", wide.matches);
		if (wide.matches) {
			pinned.append(...section);
			sidebar.append(pinned);
		} else {
			place.after(...section);
			pinned.remove();
		}
	};
	wide.addEventListener("change", arrange);
	arrange();
}

if (isHome) {
	tellStory();
}
const marked = markReports();
try {
	if (rule) {
		pinExamples();
	}
} finally {
	root.dataset.readyPinnedStory = "";
}
await marked;

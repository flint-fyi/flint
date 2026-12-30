const root = document.documentElement;
const title = root.hasAttribute("data-has-sidebar") ? document.querySelector("main h1") : undefined;
const details = document.querySelector("main .details");

try {
	// A long name breaks between its words, not inside one.
	if (title && title.childElementCount === 0) {
		title.innerHTML = title.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	if (details) {
		root.dataset.rule = "";
		const lede = document.querySelector("main .lede");
		if (lede) {
			title.after(lede);
		}
		const panel = document.querySelector(".right-sidebar-panel");
		if (panel) {
			const hung = document.createElement("div");
			hung.className = "hung";
			const place = document.createComment("details");
			details.before(place);
			const wide = matchMedia("(width >= 72rem)");
			const hang = () => {
				if (wide.matches) {
					hung.append(details);
					panel.prepend(hung);
				} else {
					hung.remove();
					place.after(details);
				}
			};
			hang();
			wide.addEventListener("change", hang);
		}
	}
} finally {
	root.setAttribute("data-ready-gear-loft", "");
}

// The title panel can be one line tall or four, and the contents beside it start below its seam.
const contentsPanel = document.querySelector(".right-sidebar-panel .sl-container");
const titlePanel = document.querySelector("main > .content-panel");
if (title && contentsPanel && titlePanel) {
	const clear = () => {
		const seam = titlePanel.getBoundingClientRect().bottom + scrollY + 28;
		const top = contentsPanel.getBoundingClientRect().top - Number.parseFloat(getComputedStyle(contentsPanel).marginTop);
		contentsPanel.style.setProperty("--clear", `${Math.max(0, Math.round(seam - top))}px`);
	};
	clear();
	document.fonts.ready.then(clear);
	addEventListener("resize", clear);
}

for (const tabs of document.querySelectorAll("main starlight-tabs")) {
	const buttons = tabs.querySelectorAll('[role="tab"]');
	for (const button of buttons) {
		for (const node of button.childNodes) {
			if (node instanceof Text) {
				node.data = node.data.replace(/[❌✅]\s*/u, "");
			}
		}
	}
	if (buttons.length === 2 && !tabs.closest(".hero")) {
		tabs.classList.add("buckled");
		for (const button of buttons) {
			for (const part of ["clip", "body"]) {
				const span = document.createElement("span");
				span.className = part;
				button.append(span);
			}
		}
	}
}

const contents = document.querySelector("starlight-toc nav > ul");
if (contents) {
	const lock = document.createElement("li");
	lock.className = "lock";
	lock.setAttribute("aria-hidden", "true");
	contents.append(lock);
	const slide = () => {
		const current = contents.querySelector('[aria-current="true"]') ?? contents.querySelector("a");
		if (current?.offsetHeight) {
			const top = current.getBoundingClientRect().top - contents.getBoundingClientRect().top;
			lock.style.setProperty("--at", `${Math.round(top + Math.min(current.offsetHeight, 30) / 2 - 15)}px`);
		}
	};
	new MutationObserver(slide).observe(contents, { attributeFilter: ["aria-current"], subtree: true });
	document.fonts.ready.then(slide);
	addEventListener("resize", slide);
}

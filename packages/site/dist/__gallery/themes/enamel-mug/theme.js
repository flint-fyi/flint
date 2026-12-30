const root = document.documentElement;

try {
	const title = document.querySelector("main h1");
	// A long name breaks between its words, not inside one.
	if (title && !title.closest(".hero") && title.childElementCount === 0) {
		title.innerHTML = title.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	const details = document.querySelector("main .details");
	for (const term of details?.querySelectorAll(":scope > dt") ?? []) {
		const fact = document.createElement("div");
		fact.className = "fact";
		term.before(fact);
		while (fact.nextElementSibling && (fact.childElementCount === 0 || fact.nextElementSibling.matches("dd"))) {
			fact.append(fact.nextElementSibling);
		}
	}
	let worn = 0;
	for (const tabs of document.querySelectorAll("main starlight-tabs")) {
		if (tabs.closest(".hero")) {
			continue;
		}
		tabs.classList.add("trayed");
		for (const tab of tabs.querySelectorAll('[role="tab"]')) {
			const isIncorrect = tab.textContent.includes("❌");
			for (const node of tab.childNodes) {
				if (node instanceof Text) {
					node.data = node.data.replace(/[❌✅]\s*/u, "");
				}
			}
			const panel = isIncorrect ? document.getElementById(tab.getAttribute("aria-controls") ?? tab.hash?.slice(1)) : undefined;
			if (panel) {
				panel.classList.add("chipped");
				panel.dataset.wear = String(worn++ % 3);
			}
		}
	}
} finally {
	root.setAttribute("data-ready-enamel-mug", "");
}

const contents = document.querySelector("starlight-toc nav > ul");
if (contents) {
	const saucer = document.createElement("li");
	saucer.className = "saucer";
	saucer.setAttribute("aria-hidden", "true");
	contents.append(saucer);
	const slide = () => {
		const current = contents.querySelector('[aria-current="true"]') ?? contents.querySelector("a");
		if (current?.offsetHeight) {
			const top = current.getBoundingClientRect().top - contents.getBoundingClientRect().top;
			saucer.style.setProperty("--at", `${Math.round(top + Math.min(current.offsetHeight, 32) / 2 - 8)}px`);
		}
	};
	new MutationObserver(slide).observe(contents, { attributeFilter: ["aria-current"], subtree: true });
	document.fonts.ready.then(slide);
	addEventListener("resize", slide);
}

// The window's reflection stays with the room, so it slips a little across the mug as you move past.
const mug = document.querySelector(".mug");
if (mug) {
	let timer;
	addEventListener("pointermove", (event) => {
		if (timer || globalThis.gallery?.reduced || event.pointerType === "touch") {
			return;
		}
		timer = setTimeout(() => {
			timer = undefined;
			mug.style.setProperty("--lean", ((event.clientX / innerWidth - 0.5) * -18).toFixed(1));
		}, 300);
	}, { passive: true });
}

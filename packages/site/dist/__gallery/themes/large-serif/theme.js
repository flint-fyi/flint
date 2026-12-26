import { isHeading, keepMenu, next, rule, split, underlineReports, verdictTabs } from "../../kits/poster/kit.mjs";

const root = document.documentElement;
const underlined = underlineReports();
try {
	const title = document.querySelector("h1#_top");
	const lede = document.querySelector(".sl-markdown-content > .lede");
	const details = document.querySelector(".sl-markdown-content > .details");
	if (rule && title && lede && details) {
		const under = document.createElement("div");
		under.className = "k-under";
		under.append(lede, details);
		title.after(under);

		const heading = document.querySelector("#examples")?.closest(".sl-heading-wrapper");
		for (const tabs of verdictTabs()) {
			const pair = document.createElement("div");
			pair.className = "k-pair";
			pair.append(...split(tabs));
			// A page with one set of examples opens on it. The rest keep theirs under the headings that explain them.
			const only = heading && next(heading) === tabs && (!next(tabs) || isHeading(next(tabs), 2));
			tabs.replaceWith(pair);
			if (only) {
				const words = heading.querySelector("h2");
				words.classList.add("sr-only");
				heading.remove();
				under.after(words, pair);
			}
		}
	}
} finally {
	root.dataset.readySerif = "";
}
await Promise.all([keepMenu(), underlined]);

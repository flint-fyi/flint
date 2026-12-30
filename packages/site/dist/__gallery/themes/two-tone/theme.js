import { rule, underlineReports } from "../../kits/poster/kit.mjs";

const root = document.documentElement;

try {
	const title = document.querySelector("h1#_top");
	const lede = document.querySelector(".sl-markdown-content > .lede");
	const details = document.querySelector(".sl-markdown-content > .details");
	if (rule && title && lede && details) {
		const statement = document.createElement("div");
		statement.className = "k-say k-statement";
		title.before(statement);
		statement.append(title, " ", lede);
		statement.after(details);
		details.classList.add("k-facts");
	}
} finally {
	root.dataset.readyTwoTone = rule ? "rule" : "";
}

await underlineReports();

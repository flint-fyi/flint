// Opens each pair of Incorrect and Correct tabs, so both sides show at once. Each side gets a heading to decorate.
export function openExamples(content) {
	const pairs = [];
	for (const tabs of content.querySelectorAll("starlight-tabs")) {
		const labels = [...tabs.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent.trim());
		if (labels.length !== 2 || labels[0] !== "❌ Incorrect" || labels[1] !== "✅ Correct") {
			continue;
		}
		const pair = document.createElement("div");
		pair.className = "examples";
		tabs.replaceWith(pair);
		pair.append(tabs);
		const sides = [...tabs.querySelectorAll('[role="tabpanel"]')].map((panel, index) => {
			const heading = document.createElement("div");
			heading.className = "verdict";
			heading.innerHTML = `<strong>${index === 0 ? "Incorrect" : "Correct"}</strong>`;
			panel.classList.add("example", index === 0 ? "incorrect" : "correct");
			panel.hidden = false;
			panel.prepend(heading);
			return { heading, panel };
		});
		pair.classList.toggle("first", pairs.length === 0);
		pairs.push({ pair, sides });
	}
	return pairs;
}

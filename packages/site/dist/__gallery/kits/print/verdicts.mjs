// Marks each Incorrect and Correct tab, and its panel, with data-verdict, and drops the emoji so a theme can draw its own mark.
export function markVerdicts() {
	const groups = [];
	for (const tabs of document.querySelectorAll("starlight-tabs:not([data-verdicts])")) {
		const found = [...tabs.querySelectorAll(':scope > .tablist-wrapper [role="tab"]')].map((tab) => {
			const [, mark, name] = /^\s*([❌✅])\s*(.*)$/u.exec(tab.textContent) ?? [];
			return { mark, name, tab };
		});
		if (found.length !== 2 || found[0].mark !== "❌" || found[1].mark !== "✅") {
			continue;
		}
		tabs.dataset.verdicts = "";
		for (const { mark, name, tab } of found) {
			const verdict = mark === "❌" ? "incorrect" : "correct";
			const label = document.createElement("span");
			label.textContent = name;
			tab.replaceChildren(label);
			tab.dataset.verdict = verdict;
			tab.parentElement.dataset.verdict = verdict;
			const panel = document.getElementById(tab.getAttribute("href").slice(1));
			panel.dataset.verdict = verdict;
		}
		groups.push(tabs);
	}
	return groups;
}

export const isRulePage = () => Boolean(document.querySelector(".sl-markdown-content > .details"));

export function randomFrom(text) {
	let state = 2166136261;
	for (const character of text) {
		state = Math.imul(state ^ character.codePointAt(0), 16777619);
	}
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

// A long rule name breaks between its words, not inside one.
export function breakName(title) {
	if (!title || title.children.length || /\s/.test(title.textContent.trim())) {
		return;
	}
	const words = title.textContent.split(/(?<=[a-z])(?=[A-Z])/);
	title.replaceChildren(...words.flatMap((word, index) => (index ? [document.createElement("wbr"), word] : [word])));
}

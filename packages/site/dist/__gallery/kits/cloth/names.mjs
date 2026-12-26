// JavaScript and TypeScript are each one word.
const wordEnd = /(?<=[a-z\d/])(?<!Java(?=Script)|Type(?=Script))(?=[A-Z])/;

// Lets a rule's name break between its words instead of inside one, in titles and tables.
export function breakNames(selector) {
	for (const element of document.querySelectorAll(selector)) {
		for (const node of [...element.childNodes]) {
			if (node.nodeType !== Node.TEXT_NODE) {
				continue;
			}
			const words = node.textContent.split(wordEnd);
			node.replaceWith(...words.flatMap((word, index) => (index === 0 ? [word] : [document.createElement("wbr"), word])));
		}
	}
}

// A size at which the longest word of a title fits on a line of its own, as a CSS length.
export function fitName(title, widthOfLetter, most) {
	const words = title.textContent.trim().split(/\s+/).flatMap((word) => word.split(wordEnd));
	const longest = Math.max(...words.map((word) => word.length));
	title.style.setProperty("--name-size", `${Math.min(most, Math.floor(title.clientWidth / (widthOfLetter * longest)))}px`);
}

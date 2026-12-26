// A rule's name is one long word. This lets a title too wide for its column break between the words inside it.
export function breakTitle() {
	const title = document.querySelector("main h1#_top");
	const name = title?.textContent ?? "";
	if (title && title.childElementCount === 0 && /^[a-z]+(?:[A-Z][a-z]*)+$/.test(name)) {
		title.replaceChildren(...name.split(/(?=[A-Z])/).flatMap((word, index) => (index ? [document.createElement("wbr"), word] : [word])));
	}
}

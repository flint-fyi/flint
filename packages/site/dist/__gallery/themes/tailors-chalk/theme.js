import { keepMenu, linkNeighbors, openExamples, refine, root, underlineReports, writeMessages } from "../../kits/workroom/kit.js";
import { keepDrawn, shift } from "../../kits/workroom/pattern.js";

const chalk = globalThis.gallery.mode === "dark";
const home = document.querySelector(".h-sheet");
root.toggleAttribute("data-wide", root.hasAttribute("data-has-sidebar") && !document.querySelector("[class*='_playground_']"));

const seams = {
	// The seam runs down beside the headline, then under it: an armhole, with the sleeve set into it.
	hero: ({ boxOf, child, height: [from, to], line }) => {
		const title = boxOf(child.querySelector("h1"));
		const say = boxOf(document.querySelector(".h-say"));
		// The seam also stays clear of the flame where the window is narrow.
		const wide = Math.min(title.right + 44, boxOf(document.querySelector(".h-flame")).left - 40);
		const narrow = say.left - 52;
		const points = [[wide, title.bottom - 110], [wide, title.bottom + 112], [narrow, title.bottom + 14], [narrow, say.top + 12]];
		const curve = line(0, 1, (at) => [0, 1].map((axis) => (1 - at) ** 3 * points[0][axis] + 3 * (1 - at) ** 2 * at * points[1][axis] + 3 * (1 - at) * at ** 2 * points[2][axis] + at ** 3 * points[3][axis]));
		return [...line(from, points[0][1] - 9, (y) => [wide, y]), ...curve, ...line(points[3][1] + 9, to, (y) => [narrow, y])];
	},
};

if (home) {
	refine();
	keepDrawn(home, { chalk, seams });
} else {
	const { laySheet, layTape, writeFacts } = await import("../../kits/workroom/sheet.js");
	try {
		refine(openExamples);
		const reported = underlineReports().then(writeMessages);
		if (root.hasAttribute("data-wide")) {
			keepMenu();
			linkNeighbors();
		}
		const sheet = laySheet();
		if (root.hasAttribute("data-wide")) {
			layTape(sheet);
		}
		if (sheet) {
			keepDrawn(sheet, { chalk, done: (pieces) => writeFacts(pieces, shift) });
		}
		await reported;
	} finally {
		root.setAttribute("data-ready-tailors-chalk", "");
	}
}

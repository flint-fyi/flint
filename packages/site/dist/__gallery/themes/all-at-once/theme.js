import { linkNeighbors, openExamples, refine, root, underlineReports, writeMessages } from "../../kits/structure/kit.js";
import { hero, strip } from "../../kits/structure/wall.js";

try {
	refine(openExamples);
	linkNeighbors();
	underlineReports().then(writeMessages);
	hero();
	strip();
} finally {
	root.dataset.readyAllAtOnce = "";
}

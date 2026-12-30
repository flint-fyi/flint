import { gatherTitle, measureTitle, refine, sectionLinks, stackExamples } from "../../kits/glow/kit.mjs";
import { underlineReports } from "../../kits/glow/reports.mjs";

refine(sectionLinks, stackExamples, gatherTitle, measureTitle);
underlineReports({ messages: true });

const hero = document.querySelector(".k-hero");
if (hero) {
	const [{ stage }, { default: panes }] = await Promise.all([import("../../kits/glow/art/stage.mjs"), import("../../kits/glow/art/panes.mjs")]);
	stage(hero.querySelector(".k-field"), panes, { over: hero });
}

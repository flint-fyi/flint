import { gatherTitle, refine, sectionLinks, stackExamples } from "../../kits/glow/kit.mjs";
import { underlineReports } from "../../kits/glow/reports.mjs";

refine(sectionLinks, stackExamples, () => gatherTitle({ contents: true }));
underlineReports();

const hero = document.querySelector(".k-hero");
if (hero) {
	const [{ stage }, { default: strands }] = await Promise.all([import("../../kits/glow/art/stage.mjs"), import("../../kits/glow/art/strands.mjs")]);
	stage(hero.querySelector(".k-field"), strands, { over: hero });
}

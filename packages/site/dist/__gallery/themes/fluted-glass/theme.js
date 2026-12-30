import { gatherTitle, refine, sectionLinks } from "../../kits/glow/kit.mjs";
import { underlineReports } from "../../kits/glow/reports.mjs";

refine(sectionLinks, gatherTitle);
underlineReports();

const hero = document.querySelector(".k-hero");
if (hero) {
	const [{ stage }, { default: glass }] = await Promise.all([import("../../kits/glow/art/stage.mjs"), import("../../kits/glow/art/glass.mjs")]);
	stage(hero.querySelector(".k-field"), glass, { anchor: [0, 0.5], over: hero });
}

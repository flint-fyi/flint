import { gatherTitle, measureTitle, refine, sectionLinks } from "../../kits/glow/kit.mjs";
import { underlineReports } from "../../kits/glow/reports.mjs";

refine(sectionLinks, gatherTitle, measureTitle);
underlineReports({ messages: true });

const hero = document.querySelector(".k-hero");
if (hero) {
	const [{ stage }, { default: heat }] = await Promise.all([import("../../kits/glow/art/stage.mjs"), import("../../kits/glow/art/heat.mjs")]);
	stage(hero.querySelector(".k-field"), heat, { over: hero });
}

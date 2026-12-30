import { gatherTitle, refine, sectionLinks } from "../../kits/glow/kit.mjs";
import { underlineReports } from "../../kits/glow/reports.mjs";

refine(sectionLinks, gatherTitle);
underlineReports();

const hero = document.querySelector(".k-hero");
if (hero) {
	const [{ stage }, { default: halo }] = await Promise.all([import("../../kits/glow/art/stage.mjs"), import("../../kits/glow/art/halo.mjs")]);
	stage(hero.querySelector(".k-field"), halo, { over: hero });
}

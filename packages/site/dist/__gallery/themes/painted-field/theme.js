import { gatherTitle, refine, sectionLinks, stackExamples } from "../../kits/glow/kit.mjs";
import { underlineReports } from "../../kits/glow/reports.mjs";

refine(sectionLinks, stackExamples, () => gatherTitle({ contents: true }));
underlineReports({ messages: true });

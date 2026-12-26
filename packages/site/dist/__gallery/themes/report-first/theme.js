import { rule, underlineReports } from "../../kits/product/kit.mjs";

if (rule) {
	document.documentElement.dataset.ruleReportFirst = "";
	await underlineReports({ messages: true });
}

// What the site says about its plugins and their rules, read from its own pages.
import { page, unescape } from "./home.mjs";

const text = (html) => unescape(html.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

const cards = [...page("rules").matchAll(/<li class="_pluginCard_.*?<\/li>/gs)].map(([card]) => ({
	description: text(/class="_description_[^"]*"[^>]*>(.*?)<\/(?:span|p|div)>/s.exec(card)?.[1] ?? ""),
	href: /href="([^"]*)"/.exec(card)[1],
	name: text(/<a [^>]*>(.*?)<\/a>/s.exec(card)[1]),
}));

export const plugins = cards.map((card) => {
	const slug = card.href.split("/")[2];
	const html = page(`rules/${slug}`);
	const rules = [...html.matchAll(/<tr><td class="_ruleNameCell_[^"]*"><code><a href="([^"]*)">(.*?)<\/a><\/code>(.*?)<\/td>(.*?)<\/tr>/gs)]
		.filter(([, href]) => href.startsWith("/rules/"))
		.map(([, href, name, about, rest]) => ({ description: /<small[^>]*>(.*?)<\/small>/s.exec(about)?.[1].trim() ?? "", href, name: text(name), preset: text(rest.replace(/<\/a>/g, " ")) }));
	const [, implemented, total] = /Implemented: (\d+) of (\d+)/.exec(text(html)) ?? [];
	return { ...card, implemented: Number(implemented ?? rules.length), rules, slug, total: Number(total ?? rules.length) };
});
if (import.meta.main) {
	for (const plugin of plugins) {
		console.log(plugin.name, plugin.slug, plugin.implemented, "/", plugin.total, plugin.rules.length, plugin.description, JSON.stringify(plugin.rules[0]));
	}
	const counts = {};
	for (const { rules } of plugins) for (const { preset } of rules) counts[preset] = (counts[preset] ?? 0) + 1;
	console.log(counts);
	const ts = {}; for (const { preset } of plugins.find(({slug}) => slug === "ts").rules) ts[preset] = (ts[preset] ?? 0) + 1;
	console.log(ts);
}

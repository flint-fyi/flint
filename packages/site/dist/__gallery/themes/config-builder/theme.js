import { entriesFor, fromHash, toElements, toHash, toText, writeConfig } from "../../kits/demo/config.js";
import { breakable, copyButton, element, isHome, loadRules, markReports, rule, tabList } from "../../kits/demo/kit.js";
import plugins from "../../kits/demo/plugins.js";

function build() {
	const { core, masks, presets } = JSON.parse(document.querySelector("#builder-data").textContent);
	const tool = document.querySelector("#builder");
	const buttons = [...tool.querySelectorAll("[data-preset]")];
	const file = tool.querySelector("[data-file]");
	const total = tool.querySelector("[data-total]");
	const list = document.querySelector("[data-rules]");
	const pressed = (button) => button.getAttribute("aria-pressed") === "true";
	const read = () => {
		const chosen = {};
		for (const { dataset } of buttons.filter(pressed)) {
			(chosen[dataset.plugin] ??= []).push(dataset.preset);
		}
		return chosen;
	};
	const bitsOf = (names) => names.reduce((bits, name) => bits | (1 << presets.indexOf(name)), 0);
	let loading;
	let latest = 0;

	async function listRules(chosen) {
		const turn = ++latest;
		const data = await (loading ??= loadRules());
		if (turn !== latest) {
			return;
		}
		const items = [];
		for (const { id, rules } of data.plugins) {
			const bits = bitsOf(chosen[id] ?? []);
			for (const [name, , own] of rules) {
				if (own & bits) {
					items.push(element("li", {}, element("a", { href: `/rules/${id}/${name.toLowerCase()}/` }, element("span", { textContent: `${id}/` }), document.createElement("wbr"), ...breakable(name))));
				}
			}
		}
		list.replaceChildren(...(items.length ? items : [element("li", { textContent: "Nothing yet. Press a preset above." })]));
	}

	function update({ keepLink = false } = {}) {
		const chosen = read();
		const before = new Set([...file.querySelectorAll(".d-line")].map((line) => line.textContent));
		const written = toElements(writeConfig(entriesFor(chosen, plugins), plugins));
		for (const line of written.querySelectorAll(".d-line")) {
			line.toggleAttribute("data-new", !before.has(line.textContent));
		}
		file.replaceChildren(written);
		const added = written.querySelector("[data-new]");
		if (added && file.scrollHeight > file.clientHeight) {
			file.scrollTop = added.offsetTop - file.clientHeight / 2;
		}
		total.textContent = Object.entries(chosen).reduce((sum, [id, names]) => sum + Object.entries(masks[id]).reduce((own, [mask, count]) => own + (mask & bitsOf(names) ? count : 0), 0), 0);
		if (!keepLink) {
			history.replaceState(history.state, "", `${location.pathname}${location.search}${toHash(chosen)}`);
		}
		void listRules(chosen);
	}

	const choose = (chosen, options) => {
		for (const button of buttons) {
			button.setAttribute("aria-pressed", String(Boolean(chosen[button.dataset.plugin]?.includes(button.dataset.preset))));
		}
		update(options);
	};
	tool.addEventListener("click", (event) => {
		const button = event.target.closest("[data-preset]");
		if (button) {
			button.setAttribute("aria-pressed", String(!pressed(button)));
			update();
		}
	});
	tool.querySelector('[data-set="core"]').addEventListener("click", () => choose(Object.fromEntries(core.map((id) => [id, plugins[id].presets.filter((name) => name === "logical" || name === "stylistic")]))));
	tool.querySelector('[data-set="none"]').addEventListener("click", () => choose({}));
	copyButton(tool.querySelector("[data-copy-config]"), () => `${toText(writeConfig(entriesFor(read(), plugins), plugins))}\n`);
	copyButton(tool.querySelector("[data-copy-link]"), () => `${location.origin}${location.pathname}${location.search}${toHash(read())}`);
	const open = () => {
		const linked = fromHash(location.hash, plugins);
		if (linked) {
			choose(linked, { keepLink: true });
		}
	};
	addEventListener("hashchange", open);
	open();
}

// The lines that turn this rule on: with each of its presets that its plugin documents, and by itself.
function showHowToTurnOn() {
	const details = document.querySelector("dl.details");
	const plugin = plugins[rule.plugin];
	if (!plugin) {
		return;
	}
	// Its page is titled "spelling", but that rule is spelling/cspell.
	const name = rule.plugin === "spelling" ? "cspell" : document.querySelector("h1#_top").textContent.trim();
	const presets = [...details.querySelectorAll("[data-preset]")].map(({ dataset }) => dataset.preset).filter((preset) => plugin.presets.includes(preset));
	const ways = [
		...presets.map((preset) => ({ entries: entriesFor({ [rule.plugin]: [preset] }, plugins), label: preset, link: toHash({ [rule.plugin]: [preset] }) })),
		{ entries: [{ files: plugin.files, plugin: rule.plugin, rule: name }], label: presets.length ? "By itself" : "Not in a preset" },
	];
	let current = ways[0];
	const tabs = ways.map(({ label }, index) => {
		const tab = element("button", { id: `turn-on-${index}`, tabIndex: index ? -1 : 0, textContent: label, type: "button" });
		tab.setAttribute("role", "tab");
		tab.setAttribute("aria-selected", String(!index));
		tab.setAttribute("aria-controls", "turn-on-lines");
		return tab;
	});
	const list = element("div", {}, ...tabs);
	list.setAttribute("role", "tablist");
	list.setAttribute("aria-label", "Ways to turn this rule on");
	const lines = element("div", { id: "turn-on-lines" });
	lines.setAttribute("role", "tabpanel");
	const copy = element("button", { textContent: "Copy the whole file", type: "button" });
	const open = element("a", { textContent: "Open in the config builder" });
	const show = () => {
		// Only what goes inside "use", without the two levels it's indented by.
		const all = writeConfig(current.entries, plugins);
		const start = all.findIndex((line) => line.map(({ text }) => text).join("") === "    {");
		const inside = all.slice(start + 1, -3).map((line) => [{ ...line[0], text: line[0].text.replace(/^ {6}/, "") }, ...line.slice(1)]);
		lines.replaceChildren(toElements(inside));
		open.hidden = !current.link;
		open.href = `/${current.link ?? ""}`;
	};
	copyButton(copy, () => `${toText(writeConfig(current.entries, plugins))}\n`);
	details.after(element("section", { className: "b-rule not-content" }, element("div", { className: "b-rule-head" }, element("h2", { textContent: "Turn it on" }), list), lines, element("p", { className: "b-rule-foot" }, copy, open)));
	tabList(list, (_tab, index) => {
		current = ways[index];
		// The panel is shared, so it always shows.
		lines.hidden = false;
		show();
	});
	show();
}

if (isHome) {
	build();
}
if (rule) {
	showHowToTurnOn();
}
await markReports();

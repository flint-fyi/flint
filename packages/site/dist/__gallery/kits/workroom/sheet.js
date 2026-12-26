// Lays a page of the docs out as one pattern sheet: a piece for its introduction, and one for each section.
import { breakable, make, panelOf, plugin, rule, rulesOf } from "./kit.js";

const root = document.documentElement;
const wide = root.hasAttribute("data-wide");

const small = (nodes) => !nodes.some((node) => node.matches?.(".expressive-code, table, starlight-tabs, .starlight-aside") || node.querySelector?.(".expressive-code, table, starlight-tabs")) && nodes.reduce((sum, node) => sum + node.textContent.length, 0) < 900;

const longest = (element) => Math.max(0, ...[...element.querySelectorAll("pre .ec-line > .code")].map((line) => line.textContent.trimEnd().length));

const tops = ["hem:16", "-hem:14", "princess:12", "-princess:12"];
const sides = [["princess:18", "0.4"], ["-princess:18", "0.6:2"], ["armhole:16", "0.35:3"]];

export function laySheet() {
	const title = document.querySelector("main h1#_top");
	const body = document.querySelector("main .sl-markdown-content");
	if (!title || !body || body.querySelector("[class*='_playground_']")) {
		return undefined;
	}
	const groups = [[]];
	for (const node of [...body.children]) {
		if (node.matches("script, style")) {
			continue;
		}
		if (node.matches(".sl-heading-wrapper.level-h2")) {
			groups.push([]);
		}
		groups.at(-1).push(node);
	}

	const sheet = make("div", { className: "r-sheet" });
	sheet.dataset.mesh = "";
	sheet.dataset.top = "shoulder:20";
	sheet.dataset.hem = "hem:14";
	const piece = (...nodes) => {
		const element = make("div", { className: "r-piece sl-markdown-content" }, ...nodes);
		element.dataset.piece = "";
		return element;
	};
	const row = (...children) => {
		const element = make("div", { className: "r-row" }, ...children);
		element.dataset.mesh = "";
		return element;
	};

	const panel = title.closest(".content-panel");
	const heading = [...title.parentElement.childNodes];
	const [introduction, ...sections] = groups;
	const contents = wide && document.querySelector(".right-sidebar-panel starlight-toc");
	const first = piece(...heading, ...introduction);
	first.classList.add("r-first");
	const rows = [];
	if (contents) {
		const aside = make("div", { className: "r-piece r-contents" }, contents);
		aside.dataset.piece = "";
		first.dataset.side = "princess:22";
		first.dataset.notch = "0.45:2";
		aside.dataset.marks = "grain:-44,-128,84";
		const top = row(first, aside);
		top.classList.add("r-top");
		rows.push(top);
	} else {
		rows.push(row(first));
	}

	for (let index = 0; index < sections.length; index += 1) {
		const nodes = sections[index];
		const tabs = nodes.find((node) => node.matches("starlight-tabs[data-open]"));
		if (wide && tabs && nodes.length === 2 && nodes[1] === tabs) {
			const [bad, good] = [...tabs.querySelectorAll('[role="tab"]')].map(panelOf);
			bad.prepend(nodes[0]);
			tabs.dataset.mesh = "";
			tabs.classList.add("r-examples");
			tabs.toggleAttribute("data-beside", longest(tabs) < 66);
			for (const example of [bad, good]) {
				example.dataset.piece = "";
				example.classList.add("r-piece");
			}
			bad.dataset.side = "-princess:20";
			good.dataset.top = "-hem:12";
			rows.push(make("div", { className: "r-row sl-markdown-content" }, tabs));
			rows.at(-1).dataset.mesh = "";
			continue;
		}
		const next = sections[index + 1];
		if (wide && next && small(nodes) && small(next)) {
			const [left, right] = [piece(...nodes), piece(...next)];
			[left.dataset.side, left.dataset.notch] = sides[rows.length % sides.length];
			left.dataset.marks = "grain:-62,-108,70";
			const pair = row(left, right);
			pair.classList.add("r-pair");
			rows.push(pair);
			index += 1;
			continue;
		}
		const section = piece(...nodes);
		section.classList.add("r-long");
		rows.push(row(section));
	}
	for (const [index, element] of rows.entries()) {
		element.dataset.top = tops[index % tops.length];
	}
	sheet.append(...rows);
	for (const tabs of sheet.querySelectorAll("starlight-tabs[data-open]:not([data-mesh])")) {
		tabs.toggleAttribute("data-beside", wide && longest(tabs) < 56);
	}
	panel.before(sheet);
	panel.remove();
	body.remove();
	return sheet;
}

// The rule's facts, written along the edge of its first piece the way a pattern names its pieces.
export function writeFacts(pieces, shift) {
	const facts = document.querySelector(".r-first > .details");
	const first = pieces.find(({ element }) => element.classList.contains("r-first"));
	if (!facts || !first) {
		return;
	}
	document.querySelector(".r-facts")?.remove();
	const edge = shift(first.sides.top, 51).filter(([x]) => x > first.box.left + 40 && x < first.box.right - 24);
	const svg = make("div", { className: "r-facts" });
	const terms = [...facts.querySelectorAll("dt")].map((term) => [term.textContent.trim(), [...term.nextElementSibling.querySelectorAll("a")]]);
	const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
	const written = terms.map(([name, links], index) => `<tspan class="term"${index ? ' dx="30"' : ""}>${escape(name)}</tspan>${links.map((link) => `<a href="${link.getAttribute("href")}"><tspan dx="11">${escape(link.textContent.trim())}</tspan></a>`).join("")}`).join("");
	svg.innerHTML = `<svg width="${Math.ceil(first.box.right)}" height="140" role="group" aria-label="About this rule"><path id="facts-edge" fill="none" d="M${edge.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}"/><text><textPath href="#facts-edge">${written}</textPath></text></svg>`;
	first.element.closest(".r-sheet").append(svg);
}

// A tape measure under the header, with a mark for every rule in this plugin, or every page beside this one.
export async function layTape(sheet) {
	const plugins = [...document.querySelectorAll("#starlight__sidebar .top-level a")]
		.filter((link, _, all) => !link.matches(".sl-blog-mobile-link") && (link.closest("details") || all.length < 24))
		.map((link) => ({ href: link.getAttribute("href"), name: link.textContent.trim() }));
	const section = document.querySelector(".starlight-sidebar-topics-current");
	const owner = rule && plugins.find(({ href }) => href === `/rules/${plugin}/`);
	const entries = rule ? await rulesOf(rule.plugin) : plugins;
	const here = globalThis.gallery.pagePath;
	const at = entries.findIndex(({ href }) => href === here);
	if (entries.length === 0) {
		return;
	}
	const links = entries.map(({ href, name }, index) => {
		const link = make("a", { href, tabIndex: index === Math.max(0, at) ? 0 : -1 }, ...(rule ? breakable(name) : [name]));
		if (index === at) {
			link.setAttribute("aria-current", "page");
		}
		return link;
	});
	const list = make("ul", { className: "tape-marks" }, ...links.map((link) => make("li", {}, link)));
	const tape = make("nav", { className: "tape" });
	tape.setAttribute("aria-label", owner ? `Rules in ${owner.name}` : "Pages in this section");
	const end = (offset, text, className) => {
		const other = at < 0 ? undefined : entries[at + offset];
		if (other) {
			tape.append(Object.assign(make("a", { className, href: other.href, title: other.name }), { ariaLabel: `${text}: ${other.name}` }));
		}
	};
	tape.append(make("a", { className: "tape-home", href: owner?.href ?? section?.getAttribute("href") ?? "/blog/" }, owner?.name ?? section?.textContent.trim() ?? "Blog"));
	end(-1, "Previous", "tape-back");
	tape.append(list);
	end(1, "Next", "tape-on");
	list.addEventListener("keydown", (event) => {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		const index = links.indexOf(document.activeElement);
		if (!step || !links[index + step]) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		links[index].tabIndex = -1;
		links[index + step].tabIndex = 0;
		links[index + step].focus();
	});
	(sheet ?? document.querySelector("main")).before(tape);
	const center = () => {
		const mark = links[Math.max(0, at)].parentElement;
		list.scrollLeft = mark.offsetLeft - (list.clientWidth - mark.offsetWidth) / 2;
	};
	center();
	document.fonts.ready.then(center);
}

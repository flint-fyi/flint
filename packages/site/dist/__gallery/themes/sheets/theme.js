import { isHeading, mark, next, rule, split, underlineReports, verdictTabs } from "../../kits/poster/kit.mjs";

const root = document.documentElement;
const most = 6;

// A sheet with more in it than the window has room for would be covered before its end is seen, so then none of them stick.
function loosen(stack) {
	const sheets = [...stack.querySelectorAll(".k-sheet")];
	const check = () => {
		stack.classList.remove("k-loose");
		const covered = sheets.some((sheet) => {
			const { insetBlockStart, position } = getComputedStyle(sheet);
			const needed = sheet.querySelector(".k-row").getBoundingClientRect().bottom - sheet.getBoundingClientRect().top;
			return position === "sticky" && needed > innerHeight - Number.parseFloat(insetBlockStart);
		});
		stack.classList.toggle("k-loose", covered);
	};
	check();
	addEventListener("resize", check);
	document.fonts.ready.then(check);
}

// Going to something on a sheet that's covered brings its sheet back, instead of leaving the focus out of sight.
function uncover(stack) {
	stack.addEventListener("focusin", ({ target }) => {
		const sheet = target.closest(".k-sheet");
		const after = sheet && next(next(sheet) ?? sheet);
		if (!after || getComputedStyle(sheet).position !== "sticky" || target.matches(".k-tab")) {
			return;
		}
		if (after.getBoundingClientRect().top < target.getBoundingClientRect().bottom) {
			sheet.previousElementSibling.scrollIntoView();
		}
	});
}

const make = (index, id, label, kind) => {
	const body = document.createElement("div");
	const tab = document.createElement("a");
	const tint = `k-tint-${(index % 5) + 1}`;
	tab.className = `k-tab ${tint}`;
	tab.href = `#${id}`;
	tab.innerHTML = kind ? mark(kind) : "";
	tab.append(label);
	body.className = `k-body ${tint}`;
	for (const element of [tab, body]) {
		element.style.setProperty("--at", index);
	}
	return { body, tab };
};

// Cuts a rule's page into sheets: a summary, Incorrect and Correct, and then one for each heading.
function stack(content) {
	const sheets = [];
	const open = (id, label, kind) => sheets.push(make(sheets.length, id, label, kind));
	const groups = verdictTabs();
	const heading = document.querySelector("#examples")?.closest(".sl-heading-wrapper");
	const only = heading && next(heading) === groups[0] && (!next(groups[0]) || isHeading(next(groups[0]), 2)) ? groups[0] : undefined;
	open("summary", "Summary");
	sheets[0].body.id = "summary";
	for (const element of [...content.children]) {
		if (element === heading && only) {
			element.remove();
			continue;
		}
		if (element === only) {
			const [bad, good] = split(element);
			for (const [pane, id, label, kind] of [[bad, "examples", "Incorrect", "bad"], [good, "correct", "Correct", "good"]]) {
				open(id, label, kind);
				const { body } = sheets.at(-1);
				body.id = id;
				body.setAttribute("aria-label", label);
				body.setAttribute("role", "group");
				body.append(...[...pane.children].slice(1));
			}
			element.remove();
			continue;
		}
		const title = isHeading(element, 2) && element.querySelector("h2");
		if (title && sheets.length < most) {
			// Its edge already says what the sheet is, so the heading is only there for those who can't see it.
			open(title.id, title.textContent.trim());
			title.classList.add("sr-only");
			sheets.at(-1).body.append(title);
			sheets.at(-1).body.id = `sheet-${title.id}`;
			sheets.at(-1).tab.hash = sheets.at(-1).body.id;
			continue;
		}
		sheets.at(-1).body.append(element);
	}
	content.style.setProperty("--sheets", sheets.length);
	content.classList.add("k-stack");
	content.replaceChildren(...sheets.flatMap(({ body, tab }) => [tab, body]));
}

const underlined = underlineReports();
try {
	const content = document.querySelector(".sl-markdown-content");
	const home = document.querySelector(".k-home > .k-stack");
	if (home) {
		loosen(home);
		uncover(home);
	}
	if (rule && content) {
		stack(content);
		if (location.hash) {
			document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
		}
	}
} finally {
	root.dataset.readySheets = rule ? "rule" : "";
}
await underlined;

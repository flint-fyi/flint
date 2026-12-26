// The gallery's controls, in a shadow root so themes and controls can't restyle each other.
const { all, built, config, errors, mode, pagePath, pickedMode, reduced, setMode, theme, urlFor } = globalThis.gallery;

const host = document.createElement("gallery-bar");
const shadow = host.attachShadow({ mode: "open" });
shadow.innerHTML = `
<style>
	:host { all: initial; }
	* { box-sizing: border-box; font: 13px/1.4 system-ui, sans-serif; }
	[hidden] { display: none !important; }
	.bar, .notes, .palette { position: fixed; z-index: 2147483647; background: #16181d; color: #f3f4f6; border: 1px solid #4b5563; border-radius: 8px; }
	.bar { inset: auto auto 12px 50%; translate: -50% 0; display: flex; align-items: center; gap: 4px; padding: 4px; max-width: calc(100vw - 16px); overflow-x: auto; white-space: nowrap; }
	button { color: inherit; background: none; border: 0; border-radius: 5px; padding: 4px 8px; cursor: pointer; }
	button:hover { background: #374151; }
	button:focus-visible, input:focus-visible { outline: 2px solid #93c5fd; }
	kbd, .muted { color: #9ca3af; }
	.current { padding: 0 6px; }
	.error { color: #fca5a5; white-space: pre-wrap; overflow-wrap: anywhere; }
	.notes { inset: auto auto 60px 50%; translate: -50% 0; width: min(36rem, calc(100vw - 16px)); max-height: 50vh; overflow: auto; padding: 12px 16px; }
	.notes p { margin: 0 0 6px; white-space: pre-wrap; }
	.palette { inset: 12vh auto auto 50%; translate: -50% 0; width: min(40rem, calc(100vw - 16px)); padding: 8px; }
	input { width: 100%; padding: 8px; color: inherit; background: #0b0d11; border: 1px solid #4b5563; border-radius: 5px; }
	ul { list-style: none; margin: 8px 0 0; padding: 0; max-height: 55vh; overflow: auto; }
	li { display: flex; gap: 8px; padding: 5px 8px; border-radius: 5px; cursor: pointer; }
	li[aria-selected="true"] { background: #374151; }
	li .muted:last-child { margin-inline-start: auto; }
</style>
<div class="bar">
	<button data-action="previous" title="Previous theme (←)">←</button>
	<span class="current"></span>
	<button data-action="next" title="Next theme (→)">→</button>
	<button data-action="palette">Themes <kbd>T</kbd></button>
	<button data-action="page"></button>
	<button data-action="mode"></button>
	<button data-action="motion"></button>
	<button data-action="notes">Notes <kbd>I</kbd></button>
	<button data-action="hide">Hide <kbd>H</kbd></button>
</div>
<div class="notes" hidden></div>
<div class="palette" hidden>
	<input aria-label="Filter themes" autocomplete="off" placeholder="Number, name or round" type="text" />
	<ul role="listbox"></ul>
</div>`;

const $ = (selector) => shadow.querySelector(selector);
const params = new URLSearchParams(location.search);

const page = config.pages.findIndex(({ path }) => path === pagePath);
$(".current").textContent = `#${theme.n} ${theme.name} · ${theme.round}`;
$("[data-action=page]").innerHTML = `<span></span> <kbd>P</kbd>`;
$("[data-action=page] span").textContent = config.pages[page]?.name ?? "Pages";
$("[data-action=mode]").innerHTML = `${mode === "dark" ? "Dark" : "Light"} <kbd>D</kbd>`;
$("[data-action=motion]").innerHTML = `${reduced ? "Reduced motion" : "Motion on"} <kbd>M</kbd>`;

function addNote(text, className) {
	const note = document.createElement("p");
	note.className = className ?? "";
	note.textContent = text;
	$(".notes").append(note);
}

function renderNotes() {
	$(".notes").replaceChildren();
	addNote(`#${theme.n} ${theme.name}`);
	addNote(theme.extends === undefined ? theme.round : `${theme.round} · builds on #${theme.extends}`, "muted");
	addNote(theme.notes ?? "");
	if (!built(theme)) {
		addNote(`Not built yet: this is ${theme.extends === undefined ? "the current site" : `#${theme.extends}, which it builds on`}.`, "error");
	}
	for (const error of errors) {
		addNote(error, "error");
	}
	if (errors.length || !built(theme)) {
		$(".notes").hidden = false;
	}
}

function reload(change) {
	sessionStorage.setItem("gallery-scroll", JSON.stringify({ page: pagePath, y: scrollY }));
	const url = new URL(location.href);
	change(url);
	if (url.href === location.href) {
		location.reload();
	} else {
		location.replace(url);
	}
}

const show = (next) =>
	reload((url) => {
		url.href = new URL(urlFor(next) + location.hash, location.href).href;
	});

function step(direction) {
	const themes = all.filter((entry) => built(entry) || entry === theme);
	show(themes.at((themes.indexOf(theme) + direction) % themes.length));
}

let selected = 0;

function matches() {
	const words = $("input").value.toLowerCase().replaceAll("#", "").trim().split(/\s+/);
	return all.filter((entry) => {
		const text = `${entry.n} ${entry.id} ${entry.name} ${entry.round}`.toLowerCase();
		return words.every((word) => text.includes(word));
	});
}

function renderPalette() {
	const found = matches();
	selected = Math.max(0, Math.min(selected, found.length - 1));
	$("ul").replaceChildren(
		...found.map((entry, index) => {
			const item = document.createElement("li");
			item.role = "option";
			item.ariaSelected = String(index === selected);
			for (const [text, className] of [
				[`#${entry.n}`, "muted"],
				[entry.name + (built(entry) ? "" : " (not built yet)"), ""],
				[entry.round, "muted"],
			]) {
				const part = document.createElement("span");
				part.className = className;
				part.textContent = text;
				item.append(part);
			}
			item.addEventListener("click", () => show(entry));
			return item;
		}),
	);
	$('li[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
}

const actions = {
	hide() {
		$(".bar").hidden = !$(".bar").hidden;
		localStorage.setItem("gallery-bar", $(".bar").hidden ? "hidden" : "shown");
	},
	mode() {
		// The observer below then reloads the page.
		setMode(mode === "dark" ? "light" : "dark");
	},
	motion() {
		localStorage.setItem("gallery-motion", reduced ? "on" : "reduced");
		reload((url) => url.searchParams.delete("motion"));
	},
	next: () => step(1),
	notes() {
		$(".notes").hidden = !$(".notes").hidden;
	},
	page() {
		location.assign(urlFor(theme, config.pages[(page + 1) % config.pages.length].path));
	},
	palette() {
		$(".palette").hidden = !$(".palette").hidden;
		$("input").value = "";
		selected = all.indexOf(theme);
		renderPalette();
		$("input").focus();
	},
	previous: () => step(-1),
};

const keys = {
	ArrowLeft: "previous",
	ArrowRight: "next",
	d: "mode",
	h: "hide",
	i: "notes",
	m: "motion",
	p: "page",
	t: "palette",
};

shadow.addEventListener("click", (event) => {
	actions[event.target.closest("[data-action]")?.dataset.action]?.();
});

$("input").addEventListener("input", () => {
	selected = 0;
	renderPalette();
});

// Clicking a tab focuses it too, but someone using the mouse still expects arrows to flip themes.
// :focus-visible can't tell the two apart, since Chrome turns it on as soon as any key goes down.
let focusedByPointer = false;
addEventListener("pointerdown", () => (focusedByPointer = true), true);
addEventListener("keydown", (event) => event.key === "Tab" && (focusedByPointer = false), true);

addEventListener(
	"keydown",
	(event) => {
		const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
		const claim = () => {
			event.preventDefault();
			event.stopImmediatePropagation();
		};

		if (!$(".palette").hidden) {
			if (key === "Escape") {
				claim();
				$(".palette").hidden = true;
			} else if (key === "ArrowDown" || key === "ArrowUp") {
				claim();
				selected += key === "ArrowDown" ? 1 : -1;
				renderPalette();
			} else if (key === "Enter") {
				claim();
				const entry = matches()[selected];
				if (entry) {
					show(entry);
				}
			}
			return;
		}

		// The site's own search and menus keep their keys while they're open.
		if (document.querySelector("dialog[open]")) {
			return;
		}

		if ((event.metaKey || event.ctrlKey) && key === "k") {
			claim();
			actions.palette();
			return;
		}

		const [target] = event.composedPath();
		const typing = target instanceof Element && (target.isContentEditable || target.matches("input, select, textarea"));
		const usesArrows =
			key.startsWith("Arrow") &&
			target instanceof Element &&
			!focusedByPointer &&
			target.closest("[role=tab], [role=listbox], [role=menu], [role=slider], [role=separator], [role=radiogroup], audio, video");
		if (typing || usesArrows || event.metaKey || event.ctrlKey || event.altKey || !(key in keys)) {
			return;
		}
		claim();
		actions[keys[key]]();
	},
	true,
);

if (config.exported) {
	// Netlify's own toolbar covers the bottom of every preview page.
	const style = document.createElement("style");
	style.textContent = "[data-netlify-deploy-id] { display: none !important; }";
	document.head.append(style);

	// A shared copy holds only a few pages, so its other links go to the live site.
	addEventListener(
		"click",
		(event) => {
			const link = event.composedPath().find((element) => element instanceof HTMLAnchorElement);
			if (!link || link.origin !== location.origin || link.pathname.includes(".")) {
				return;
			}
			const path = link.pathname.replace(/\/?$/, "/");
			const known = config.pages.find((entry) => entry.path.toLowerCase() === path.toLowerCase());
			if (known) {
				link.pathname = known.path;
			} else if (config.liveSite) {
				link.href = new URL(link.pathname + link.hash, config.liveSite).href;
			}
		},
		true,
	);
}

// The site's own light and dark picker doesn't reload the page, but themes expect a fresh start in each mode.
// Going by the saved choice, not the attribute, keeps a theme that sets the attribute itself from reloading forever.
new MutationObserver((_, observer) => {
	const picked = pickedMode();
	if (picked !== mode) {
		observer.disconnect();
		setMode(picked);
		reload((url) => url.searchParams.delete("mode"));
	}
}).observe(document.documentElement, { attributeFilter: [config.mode.attribute] });

addEventListener("gallery-error", renderNotes);
renderNotes();
$(".bar").hidden = localStorage.getItem("gallery-bar") === "hidden";
if (params.get("bar") !== "0") {
	document.body.append(host);
}

const scroll = JSON.parse(sessionStorage.getItem("gallery-scroll") ?? "null");
sessionStorage.removeItem("gallery-scroll");
if (scroll?.page === pagePath) {
	scrollTo({ behavior: "instant", top: scroll.y });
}

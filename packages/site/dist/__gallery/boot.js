// Runs first on every page: picks the theme, sets the color mode and motion, and collects errors.
{
	const { config, themes } = globalThis.galleryData;
	const root = document.documentElement;
	const params = new URLSearchParams(location.search);
	const real = globalThis.matchMedia.bind(globalThis);

	const errors = [];
	const report = (message) => {
		if (errors.includes(message)) {
			return;
		}
		errors.push(message);
		root.dataset.galleryErrors = JSON.stringify(errors);
		dispatchEvent(new CustomEvent("gallery-error"));
	};
	// Capturing also catches stylesheets, scripts and images that fail to load.
	addEventListener(
		"error",
		(event) => {
			const { target } = event;
			report(
				target instanceof Element
					? `Failed to load ${target.src || target.href || target.tagName}`
					: String(event.error?.stack ?? event.message),
			);
		},
		true,
	);
	addEventListener("unhandledrejection", (event) => {
		report(`Unhandled rejection: ${event.reason?.stack ?? event.reason}`);
	});

	const current = { id: "0-current", n: 0, name: "Current site", notes: "The site as it is today.", pages: [], round: "Baseline" };
	const all = [current, ...themes];
	// Links show the number and the slug. If the number has changed since, the slug decides.
	const linkName = (theme) => (theme === current ? theme.id : `${theme.n}-${theme.id}`);
	// Takes a link's number and slug, or either one alone.
	const find = (key) =>
		/^\d+$/.test(key)
			? all.find((theme) => theme.n === Number(key))
			: all.find((theme) => theme.id === key || theme.id === String(key).replace(/^\d+-/, ""));
	const built = (theme) => theme.n === 0 || theme.css || theme.js || theme.pages.length > 0;

	// A link opened in a new tab has no theme in its URL or session, but knows which page it came from.
	const referrer = document.referrer.startsWith(`${location.origin}/`)
		? new URL(document.referrer).searchParams.get("theme")
		: undefined;
	const requested = params.get("theme") ?? sessionStorage.getItem("gallery-theme") ?? referrer ?? "0";
	const found = find(requested);
	const theme = found ?? current;
	if (!found) {
		report(`There is no theme ${requested}`);
	}
	sessionStorage.setItem("gallery-theme", theme.id);

	// A theme's ancestors come first, so each theme only holds what it changes.
	const chain = [];
	for (let next = theme; next; ) {
		chain.unshift(next);
		const parent = next.extends === undefined ? undefined : find(next.extends);
		if (next.extends !== undefined && (!parent || chain.includes(parent))) {
			report(`#${next.n} extends #${next.extends}, which ${parent ? "extends it back" : "doesn't exist"}`);
			break;
		}
		next = parent;
	}

	const override = /^\/__gallery\/themes\/[^/]+\/pages(\/.*)$/.exec(location.pathname);
	const pagePath = (override?.[1] ?? location.pathname).replace(/index\.html$/, "");

	function urlFor(nextTheme, path = pagePath) {
		const nextParams = new URLSearchParams(location.search);
		nextParams.set("theme", linkName(nextTheme));
		return `${path}?${nextParams}`;
	}

	// Keeps ?theme= in the URL while following the site's links, and opens a theme's own copy of a page.
	const owner = chain.findLast((entry) => entry.pages.includes(pagePath));
	const pathname = owner ? `/__gallery/themes/${owner.id}/pages${pagePath}` : pagePath;
	if (found && (params.get("theme") !== linkName(theme) || (location.pathname !== new URL(pathname, location.href).pathname && (owner || override)))) {
		location.replace(urlFor(theme, pathname) + location.hash);
	}

	// The site's own setting is the only record of the mode, so the site's own picker keeps working too.
	const { mode: modeConfig } = config;
	const storageKey = modeConfig.storageKey ?? "gallery-mode";
	const resolveMode = (stored) =>
		stored === "light" || (stored && stored === modeConfig.light)
			? "light"
			: stored === "dark" || (stored && stored === modeConfig.dark)
				? "dark"
				: real("(prefers-color-scheme: light)").matches
					? "light"
					: "dark";
	const chosenMode = () => resolveMode(localStorage.getItem(storageKey));
	// What the site's own picker last chose. With no storage key to read, all there is to go by is the page.
	const pickedMode = () => {
		if (modeConfig.storageKey) {
			return chosenMode();
		}
		if (modeConfig.attribute === "class") {
			return root.classList.contains(modeConfig.dark) ? "dark" : "light";
		}
		const shown = root.getAttribute(modeConfig.attribute);
		return ["light", "dark"].find((name) => modeConfig[name] === shown) ?? mode;
	};
	const mode = params.has("mode") ? resolveMode(params.get("mode")) : chosenMode();

	function showMode(next) {
		if (modeConfig.attribute === "class") {
			// Some sites only have a class for dark.
			root.classList.remove(...[modeConfig.light, modeConfig.dark].filter(Boolean));
			root.classList.add(...[modeConfig[next]].filter(Boolean));
		} else {
			root.setAttribute(modeConfig.attribute, modeConfig[next]);
		}
	}
	function setMode(next) {
		localStorage.setItem(storageKey, modeConfig[next] || next);
		showMode(next);
	}
	if (params.has("mode")) {
		setMode(mode);
	} else {
		showMode(mode);
	}

	const motion = params.get("motion") ?? localStorage.getItem("gallery-motion");
	const reduced = motion === "reduced" || (motion !== "on" && real("(prefers-reduced-motion: reduce)").matches);
	root.dataset.motion = reduced ? "reduced" : "on";
	globalThis.matchMedia = (query) =>
		real(
			query.replace(
				/\(\s*prefers-reduced-motion\s*(?::\s*(reduce|no-preference)\s*)?\)/g,
				(_, value = "reduce") =>
					(value === "reduce") === reduced ? "(min-width: 0px)" : "(max-width: 0px)",
			),
		);

	globalThis.gallery = {
		all,
		built,
		config,
		errors,
		mode,
		pagePath,
		pickedMode,
		reduced,
		setMode,
		theme,
		urlFor,
		// Called at the end of <head>. document.write blocks rendering, so there's no flash of the old site.
		writeTheme() {
			root.dataset.galleryTheme = theme.id;
			for (const entry of chain) {
				const base = `/__gallery/themes/${entry.id}`;
				if (entry.css) {
					document.write(`<link href="${base}/theme.css" rel="stylesheet">`);
				}
				if (entry.js) {
					document.write(`<script src="${base}/theme.js" type="module"></script>`);
				}
			}
		},
	};
}

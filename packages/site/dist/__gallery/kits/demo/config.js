// Writes a flint.config.ts the way Flint's docs do. It's used by the config builder and by its rule pages, and build.mjs checks it against the docs' own examples.
const width = 80;

const tag = (role, text) => ({ role, text });
const plain = (text) => tag(undefined, text);
const punctuation = (text) => tag("punct", text);

const list = (items, separator) => items.flatMap((item, index) => (index ? [plain(separator), ...item] : item));
const length = (parts) => parts.reduce((sum, { text }) => sum + text.length, 0);
const preset = (variable, name) => [plain(variable), tag("key", "."), tag("name", "presets"), tag("key", "."), tag("type", name)];
const access = (path) => path.split(".").flatMap((name, index, all) => (index ? [tag("key", "."), index === all.length - 1 ? tag("type", name) : tag("name", name)] : [plain(name)]));

// Each entry is { files, rules }, where files is like "ts.files.all" and rules has pieces from preset() or a rule by its name.
export function writeConfig(entries, plugins) {
	const names = new Set(["defineConfig"]);
	const packages = new Map();
	for (const { files, plugin } of entries) {
		const { from, variable } = plugins[plugin];
		if (from === "flint") {
			names.add(variable);
		} else {
			packages.set(from, variable);
		}
		const [source] = files.split(".");
		const owner = Object.values(plugins).find((each) => each.variable === source);
		if (!owner || owner.from === "flint") {
			names.add(source);
		}
	}
	const bring = (what, from) => [tag("key", "import"), plain(" "), punctuation("{"), plain(` ${what} `), punctuation("}"), plain(" "), tag("key", "from"), plain(" "), punctuation('"'), tag("string", from), punctuation('"'), plain(";")];
	const lines = [
		...[...packages].sort(([a], [b]) => a.localeCompare(b)).map(([from, variable]) => bring(variable, from)),
		bring([...names].sort((a, b) => a.localeCompare(b)).join(", "), "flint"),
		[],
		[tag("key", "export"), plain(" "), tag("key", "default"), plain(" "), tag("name", "defineConfig"), punctuation("({")],
	];
	if (!entries.length) {
		lines.push([plain("  use: "), punctuation("[]"), plain(",")]);
	} else {
		lines.push([plain("  use: "), punctuation("[")]);
		for (const { files, plugin, presets, rule } of entries) {
			const { variable } = plugins[plugin];
			lines.push([plain("    "), punctuation("{")], [plain("      files: "), ...access(files), plain(",")]);
			if (rule) {
				lines.push([plain("      rules: "), plain(variable), tag("key", "."), tag("name", "rules"), punctuation("({")], [plain(`        ${rule}: `), tag("number", "true"), plain(",")], [plain("      "), punctuation("})"), plain(",")]);
			} else if (presets.length === 1) {
				lines.push([plain("      rules: "), ...preset(variable, presets[0]), plain(",")]);
			} else {
				const items = presets.map((name) => preset(variable, name));
				const line = [plain("      rules: "), punctuation("["), ...list(items, ", "), punctuation("]"), plain(",")];
				lines.push(...(length(line) <= width ? [line] : [[plain("      rules: "), punctuation("[")], ...items.map((item) => [plain("        "), ...item, plain(",")]), [plain("      "), punctuation("]"), plain(",")]]));
			}
			lines.push([plain("    "), punctuation("}"), plain(",")]);
		}
		lines.push([plain("  "), punctuation("]"), plain(",")]);
	}
	lines.push([punctuation("})"), plain(";")]);
	return lines;
}

export const toText = (lines) => lines.map((line) => line.map(({ text }) => text).join("")).join("\n");

export function toElements(lines) {
	const pre = document.createElement("pre");
	pre.className = "d-code";
	pre.tabIndex = 0;
	const code = pre.appendChild(document.createElement("code"));
	for (const line of lines) {
		const row = code.appendChild(document.createElement("span"));
		row.className = "d-line";
		row.dataset.text = line.map(({ text }) => text).join("");
		if (!line.length) {
			row.append(" ");
		}
		for (const { role, text } of line) {
			if (role) {
				const piece = row.appendChild(document.createElement("i"));
				piece.className = `s-${role}`;
				piece.textContent = text;
			} else {
				row.append(text);
			}
		}
	}
	return pre;
}

// What's switched on, as { ts: ["logical"] }, in the order that the docs' own example has: by name, with what's for all files last.
export function entriesFor(chosen, plugins) {
	return Object.entries(chosen)
		.filter(([, presets]) => presets.length)
		.sort(([a], [b]) => (plugins[a].files === "globs.all") - (plugins[b].files === "globs.all") || plugins[a].variable.localeCompare(plugins[b].variable))
		.flatMap(([plugin, presets]) => {
			const { files, only } = plugins[plugin];
			const together = presets.filter((name) => !only[name]);
			return [...(together.length ? [{ files, plugin, presets: together }] : []), ...presets.filter((name) => only[name]).map((name) => ({ files: only[name], plugin, presets: [name] }))];
		});
}

// #turn-on=ts:logical,stylistic;md:logical
export const toHash = (chosen) => `#turn-on=${Object.entries(chosen).filter(([, presets]) => presets.length).map(([plugin, presets]) => `${plugin}:${presets.join(",")}`).join(";")}`;
export function fromHash(hash, plugins) {
	const [, value] = /^#turn-on=(.*)$/.exec(decodeURIComponent(hash)) ?? [];
	if (value === undefined) {
		return undefined;
	}
	return Object.fromEntries(
		value
			.split(";")
			.map((part) => part.split(":"))
			.filter(([plugin]) => Object.hasOwn(plugins, plugin))
			.map(([plugin, presets = ""]) => [plugin, presets.split(",").filter((name) => plugins[plugin].presets.includes(name))]),
	);
}

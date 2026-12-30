// Every plugin's solid, one picture each: studio.py kits/render/plugins-art.js <folder> '{"mode": "light"}'
import { still as one } from "../../themes/solids/solids.js";

export const solidOf = { astro: "perch", browser: "globe", changesets: "coins", css: "arch", flint: "stone", json: "brackets", jsx: "wedges", md: "hash", next: "ramp", node: "hexagon", nuxt: "pyramid", "package-json": "crate", react: "torus", solid: "ball", spelling: "pencil", svelte: "bend", ts: "blocks", vitest: "jack", vue: "bowls", yaml: "steps" };

export async function still({ mode }) {
	const list = [];
	for (const [plugin, kind] of Object.entries(solidOf)) {
		list.push([`${plugin}-${mode}`, await one({ height: 360, kind, mode, passes: 260, width: 360 })]);
	}
	return list;
}

// Knaps a stone and draws it, away from the page's own thread.
import { draw } from "../../kits/museum/ink.mjs";
import { knap } from "../../kits/museum/knap.mjs";
import { tools } from "../../kits/museum/tools.mjs";

addEventListener("message", ({ data: { kind, night, seed, tall } }) => {
	const { arrange, cut, size = 1, ...shape } = tools[kind];
	const { height, ink, width } = draw(knap({ ...shape, seed }), { arrange, cut, night, seed, tall: Math.round(tall * Math.max(size, 0.75)) });
	postMessage({ height, ink, width }, [ink.buffer]);
});

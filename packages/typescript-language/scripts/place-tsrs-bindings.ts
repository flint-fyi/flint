// Copies the addons that CI built, from a directory with one
// `tsrs-binding-<platform>` folder per platform, into their packages.
// It fails unless every platform's package gets its files, so that publishing
// never goes on without one.
import { copyFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { tsrsBindingPlatforms } from "../src/tsrsBindingPlatforms.ts";

const [downloaded] = process.argv.slice(2);
if (!downloaded) {
	throw new Error("Pass the directory that CI downloaded the addons into.");
}

const files = ["THIRD-PARTY-NOTICES.txt", "tsrs.node"];
const platforms = Object.keys(tsrsBindingPlatforms);
const expected = new Set(platforms.map((name) => `tsrs-binding-${name}`));
const unknown = readdirSync(downloaded).filter((name) => !expected.has(name));
if (unknown.length) {
	throw new Error(`Found addons for unknown platforms: ${unknown.join(", ")}.`);
}

const missing = platforms.flatMap((name) =>
	files
		.map((file) => path.join(downloaded, `tsrs-binding-${name}`, file))
		.filter((file) => !existsSync(file)),
);
if (missing.length) {
	throw new Error(`Missing built files:\n${missing.join("\n")}`);
}

for (const name of platforms) {
	for (const file of files) {
		copyFileSync(
			path.join(downloaded, `tsrs-binding-${name}`, file),
			path.join(import.meta.dirname, "../npm", name, file),
		);
	}
}

console.log(`Placed the tsrs binding for ${platforms.join(", ")}.`);

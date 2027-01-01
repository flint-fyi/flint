import { describe, expect, it } from "vitest";

import { isInstalledPath } from "./isInstalledPath.ts";

describe(isInstalledPath, () => {
	it.each([
		["/root/node_modules/library/index.d.ts", true],
		["/root/node_modules/@types/node/package.json", true],
		[
			"/root/node_modules/.pnpm/@types+node@1.0.0/node_modules/@types/node/index.d.ts",
			true,
		],
		["/store/library/1.0.0/node_modules/library/index.d.ts", true],
		["/root/node_modules/JSONStream/index.d.ts", true],
		["/root/node_modules/$app/types/index.d.ts", false],
		["/root/node_modules/.prisma/client/index.d.ts", false],
		["/root/node_modules/@types/$app/index.d.ts", false],
		["/root/node_modules/_private/index.d.ts", false],
		["/root/src/index.ts", false],
	])("%s is installed: %s", (filePath, expected) => {
		expect(isInstalledPath(filePath)).toBe(expected);
	});
});

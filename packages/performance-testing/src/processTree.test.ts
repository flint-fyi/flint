import { describe, expect, it } from "vitest";

import { findProcessTree, readProcessMemory } from "./processTree.ts";

const listed = `
    1     0 /sbin/launchd
  100     1 /usr/local/bin/node
  103   102 /opt/with spaces/helper
  101   100 /repo/node_modules/@typescript/lib/tsc
  102   100 sh
  200     1 /repo/node_modules/@typescript/lib/tsc
`;

describe(findProcessTree, () => {
	it("finds every descendant when they are listed in any order", () => {
		expect(findProcessTree(listed, 100, "node")).toEqual([
			{ id: 100, name: "node" },
			{ id: 101, name: "tsc" },
			{ id: 102, name: "sh" },
			{ id: 103, name: "helper" },
		]);
	});

	it("uses the given root name when ps lists a thread name instead", () => {
		expect(findProcessTree("7 1 node-MainThread", 7, "node")).toEqual([
			{ id: 7, name: "node" },
		]);
	});

	it("keeps the same name when a process is exiting", () => {
		expect(
			findProcessTree(
				"7 1 node\n8 7 (tsc)\n9 7 tsc <defunct>\n10 7 <defunct>",
				7,
				"node",
			),
		).toEqual([
			{ id: 7, name: "node" },
			{ id: 8, name: "tsc" },
			{ id: 9, name: "tsc" },
		]);
	});

	it("finds nothing when the process already exited", () => {
		expect(findProcessTree(listed, 300, "node")).toEqual([]);
	});
});

describe(readProcessMemory, () => {
	it("converts kibibytes and skips processes when they already exited", () => {
		expect(
			readProcessMemory("  100  51200\n  101      0\n", [
				{ id: 100, name: "node" },
				{ id: 101, name: "tsc" },
				{ id: 102, name: "sh" },
			]),
		).toEqual([{ bytes: 51_200 * 1024, name: "node" }]);
	});
});

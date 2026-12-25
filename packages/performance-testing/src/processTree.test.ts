import { describe, expect, it } from "vitest";

import { findProcessTree } from "./processTree.ts";

const listed = `
    1     0    100 launchd
  100     1  51200 node
  103   102     30 helper app
  101   100  20480 tsc
  102   100     10 sh
  200     1  20480 tsc
`;

describe(findProcessTree, () => {
	it("finds every descendant when they are listed in any order", () => {
		expect(findProcessTree(listed, 100, "node")).toEqual([
			{ bytes: 51_200 * 1024, name: "node" },
			{ bytes: 20_480 * 1024, name: "tsc" },
			{ bytes: 10 * 1024, name: "sh" },
			{ bytes: 30 * 1024, name: "helper app" },
		]);
	});

	it("uses the given root name when ps lists another one", () => {
		expect(findProcessTree("7 1 8 MainThread", 7, "node")).toEqual([
			{ bytes: 8 * 1024, name: "node" },
		]);
	});

	it("keeps the same name when Node.js has renamed its main thread", () => {
		expect(
			findProcessTree(
				"7 1 8 node\n8 7 4 node\n9 7 4 node-MainThread",
				7,
				"node",
			),
		).toEqual([
			{ bytes: 8 * 1024, name: "node" },
			{ bytes: 4 * 1024, name: "node" },
			{ bytes: 4 * 1024, name: "node" },
		]);
	});

	it("keeps the same name when a process is exiting", () => {
		expect(
			findProcessTree(
				"7 1 8 node\n8 7 0 (tsc)\n9 7 0 tsc <defunct>\n10 7 0 <defunct>",
				7,
				"node",
			),
		).toEqual([
			{ bytes: 8 * 1024, name: "node" },
			{ bytes: 0, name: "tsc" },
			{ bytes: 0, name: "tsc" },
		]);
	});

	it("finds nothing when the process already exited", () => {
		expect(findProcessTree(listed, 300, "node")).toEqual([]);
	});
});

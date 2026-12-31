import { beforeEach, describe, expect, it } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import type { VFSLinterHost } from "../types/host.ts";
import { resolveGitExcludePath } from "./resolveGitExcludePath.ts";

describe(resolveGitExcludePath, () => {
	let host: VFSLinterHost;

	beforeEach(() => {
		host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
	});

	it("uses .git itself when it is a directory", () => {
		host.vfsUpsertFile("/repo/.git/HEAD", "ref: refs/heads/main\n");

		expect(resolveGitExcludePath(host, "/repo")).toBe(
			"/repo/.git/info/exclude",
		);
	});

	it("follows the .git file of a submodule", () => {
		host.vfsUpsertFile("/repo/sub/.git", "gitdir: ../.git/modules/sub\n");

		expect(resolveGitExcludePath(host, "/repo/sub")).toBe(
			"/repo/.git/modules/sub/info/exclude",
		);
	});

	it("follows the .git and commondir files of a linked worktree", () => {
		host.vfsUpsertFile("/linked/.git", "gitdir: /repo/.git/worktrees/linked\n");
		host.vfsUpsertFile("/repo/.git/worktrees/linked/commondir", "../..\n");

		expect(resolveGitExcludePath(host, "/linked")).toBe(
			"/repo/.git/info/exclude",
		);
	});

	it("follows a commondir file inside a .git directory", () => {
		host.vfsUpsertFile("/repo/.git/commondir", "/shared.git\n");

		expect(resolveGitExcludePath(host, "/repo")).toBe(
			"/shared.git/info/exclude",
		);
	});

	it("keeps a trailing space in the commondir path", () => {
		host.vfsUpsertFile("/repo/.git/commondir", "../../shared.git \n");

		expect(resolveGitExcludePath(host, "/repo")).toBe(
			"/shared.git /info/exclude",
		);
	});

	it("does not follow a .git file without a gitdir path", () => {
		host.vfsUpsertFile("/repo/.git", "../shared.git\n");

		expect(resolveGitExcludePath(host, "/repo")).toBe(
			"/repo/.git/info/exclude",
		);
	});

	it("keeps the leading slashes of a Windows network path", () => {
		expect(resolveGitExcludePath(host, "//server/share/repo")).toBe(
			"//server/share/repo/.git/info/exclude",
		);
	});
});

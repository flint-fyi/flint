import path from "node:path/posix";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import type { VFSLinterHost } from "../types/host.ts";
import { createGitignoreFilter } from "./createGitignoreFilter.ts";

describe("createGitignoreFilter", () => {
	const integrationRoot = "/root";

	let host: VFSLinterHost;

	beforeEach(() => {
		host = createVFSLinterHost({
			caseSensitive: true,
			cwd: integrationRoot,
		});
	});

	it("returns true for files when no .gitignore exists", () => {
		const filePath = path.join(integrationRoot, "src", "file.ts");
		host.vfsUpsertFile(filePath, "content");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(filePath)).toBe(true);
	});

	it.each(["missing", "empty"])(
		"applies info/exclude when the root .gitignore is %s",
		(state) => {
			host.vfsUpsertFile("/root/.git/info/exclude", "/local.ts\nbuild/");
			if (state === "empty") {
				host.vfsUpsertFile("/root/.gitignore", "");
			}

			const isNotIgnored = createGitignoreFilter(host);

			expect(isNotIgnored("/root/local.ts")).toBe(false);
			expect(isNotIgnored("/root/src/local.ts")).toBe(true);
			expect(isNotIgnored("/root/build/index.ts")).toBe(false);
		},
	);

	it("applies .gitignore when info/exclude is missing", () => {
		host.vfsUpsertFile("/root/.git/HEAD", "ref: refs/heads/main\n");
		host.vfsUpsertFile("/root/.gitignore", "*.log");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored("/root/debug.log")).toBe(false);
		expect(isNotIgnored("/root/index.ts")).toBe(true);
	});

	it.each(["root", "root "])(
		"applies info/exclude at the root of a submodule named %j",
		(name) => {
			host.vfsUpsertFile("/root/.git", `gitdir: ../.git/modules/${name}\r\n`);
			host.vfsUpsertFile(`/.git/modules/${name}/info/exclude`, "/local.ts");

			const isNotIgnored = createGitignoreFilter(host);

			expect(isNotIgnored("/root/local.ts")).toBe(false);
			expect(isNotIgnored("/root/src/local.ts")).toBe(true);
		},
	);

	it.each([true, false])(
		"applies .gitignore over info/exclude in a VFS overlay with caseSensitive=%s",
		(caseSensitive) => {
			const baseHost = createVFSLinterHost({ caseSensitive, cwd: "/repo" });
			baseHost.vfsUpsertFile(
				"/root/.git",
				"gitdir: ../repo/.git/worktrees/root\n",
			);
			baseHost.vfsUpsertFile(
				"/repo/.git/worktrees/root/commondir",
				"../..\r\n",
			);
			const workspace = createVFSLinterHost({ baseHost, cwd: "/root" });
			workspace.vfsUpsertFile(
				"/repo/.git/info/exclude",
				"generated/\n*.log\n!debug.log\nLocal.ts",
			);
			workspace.vfsUpsertFile(
				"/root/.gitignore",
				"!generated/\n!keep.log\ndebug.log",
			);
			workspace.vfsUpsertFile("/root/src/.gitignore", "!nested.log");

			const isNotIgnored = createGitignoreFilter(workspace);

			expect(isNotIgnored("/root/generated/index.ts")).toBe(true);
			expect(isNotIgnored("/root/generated/debug.log")).toBe(false);
			expect(isNotIgnored("/root/generated/other.log")).toBe(false);
			expect(isNotIgnored("/root/keep.log")).toBe(true);
			expect(isNotIgnored("/root/src/nested.log")).toBe(true);
			expect(isNotIgnored("/root/local.ts")).toBe(caseSensitive);
		},
	);

	it.each([true, false])(
		"matches file and directory names with caseSensitive=%s",
		(caseSensitive) => {
			const workspace = createVFSLinterHost({ caseSensitive, cwd: "/root" });
			workspace.vfsUpsertFile("/root/.gitignore", "Local.ts\nBuild/");
			workspace.vfsUpsertFile("/root/src/.gitignore", "/Generated.ts");

			const isNotIgnored = createGitignoreFilter(workspace);

			expect(isNotIgnored("/root/Local.ts")).toBe(false);
			expect(isNotIgnored("/root/local.ts")).toBe(caseSensitive);
			expect(isNotIgnored("/root/build/index.ts")).toBe(caseSensitive);
			expect(isNotIgnored("/root/src/generated.ts")).toBe(caseSensitive);
		},
	);

	it("keeps ignore rules within the working directory", () => {
		host.vfsUpsertFile("/.gitignore", "*.ts");
		host.vfsUpsertFile("/root/.gitignore", "*.log");
		host.vfsUpsertFile("/root-other/.gitignore", "*.ts");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored("/root")).toBe(true);
		expect(isNotIgnored("/root/index.ts")).toBe(true);
		expect(isNotIgnored("/root/debug.log")).toBe(false);
		expect(isNotIgnored("/root-other/index.ts")).toBe(true);
		expect(isNotIgnored("/root/../root-other/debug.log")).toBe(true);
	});

	it("normalizes Windows paths before checking the working directory", () => {
		const workspace = createVFSLinterHost({
			caseSensitive: false,
			cwd: "C:/Root",
		});
		workspace.vfsUpsertFile("C:/Root/.gitignore", "/src/local.ts");

		const isNotIgnored = createGitignoreFilter(workspace);

		expect(isNotIgnored("C:/root/src/local.ts")).toBe(false);
		expect(isNotIgnored("C:\\ROOT\\src\\local.ts")).toBe(false);
		expect(isNotIgnored("C:/other/../Root/src/local.ts")).toBe(false);
		expect(isNotIgnored("C:/Root/src/index.ts")).toBe(true);
	});

	it.each(["/", "C:/"])("applies rules at the file system root %s", (cwd) => {
		const workspace = createVFSLinterHost({ caseSensitive: false, cwd });
		workspace.vfsUpsertFile(`${cwd}.gitignore`, "/src/local.ts");
		const isNotIgnored = createGitignoreFilter(workspace);

		expect(isNotIgnored(`${cwd}src/local.ts`)).toBe(false);
		expect(isNotIgnored(`${cwd}src/index.ts`)).toBe(true);
	});

	it("ignores comments and empty lines", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			"# This is a comment\n\n*.log\n   \n# Another comment",
		);
		const logFile = path.join(integrationRoot, "debug.log");
		const tsFile = path.join(integrationRoot, "index.ts");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(logFile)).toBe(false);
		expect(isNotIgnored(tsFile)).toBe(true);
	});

	it("handles escaped hash at the beginning", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			"#comment.txt\n\\#real.txt",
		);
		const comment = path.join(integrationRoot, "comment.txt");
		const hashFile = path.join(integrationRoot, "#real.txt");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(comment)).toBe(true);
		expect(isNotIgnored(hashFile)).toBe(false);
	});

	it("handles non-escaped trailing spaces (automatically removed)", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			"*.log    ", // 4 trailing spaces (non-escaped)
		);
		const logFile = path.join(integrationRoot, "test.log");
		const txtFile = path.join(integrationRoot, "test.txt");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(logFile)).toBe(false);
		expect(isNotIgnored(txtFile)).toBe(true);
	});

	it("handles escaped trailing spaces", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			// First pattern: "file\ with\ space " (non-escaped trailing space, will be removed)
			// Second pattern: "file\ with\ escapedSpace\ " (escaped trailing space, will be kept)
			"file\\ with\\ space \nfile\\ with\\ escapedSpace\\ ",
		);

		const fileNoTrailingSpace = path.join(integrationRoot, "file with space");
		const fileWithExtraSpace = path.join(integrationRoot, "file with space ");

		const fileWithEscapedSpace = path.join(
			integrationRoot,
			"file with escapedSpace ",
		);

		const fileWithDifferentName = path.join(
			integrationRoot,
			"file with space.js",
		);
		const normalFile = path.join(integrationRoot, "normal.txt");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(fileNoTrailingSpace)).toBe(false);
		expect(isNotIgnored(fileWithExtraSpace)).toBe(true);
		expect(isNotIgnored(fileWithEscapedSpace)).toBe(false);
		expect(isNotIgnored(fileWithDifferentName)).toBe(true);
		expect(isNotIgnored(normalFile)).toBe(true);
	});

	it("treats leading spaces as part of the pattern", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "  *.log");
		const logFile = path.join(integrationRoot, "test.log");
		const logFileWithSpaces = path.join(integrationRoot, "  test.log");
		const txtFile = path.join(integrationRoot, "test.txt");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(logFile)).toBe(true);
		expect(isNotIgnored(logFileWithSpaces)).toBe(false);
		expect(isNotIgnored(txtFile)).toBe(true);
	});

	it("handles negation patterns", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			"*.log\n!important.log",
		);
		const debugLog = path.join(integrationRoot, "debug.log");
		const importantLog = path.join(integrationRoot, "important.log");
		const importantLogNegated = path.join(integrationRoot, "!important.log");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(debugLog)).toBe(false);
		expect(isNotIgnored(importantLogNegated)).toBe(false);
		expect(isNotIgnored(importantLog)).toBe(true);
	});

	it("handles escaped exclamation mark at the beginning", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			String.raw`\!literal.txt`,
		);
		const literal = path.join(integrationRoot, "!literal.txt");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(literal)).toBe(false);
	});

	it("cannot re-include files when parent directory is excluded", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			"parent/\n!parent/child.txt",
		);
		const childFile = path.join(integrationRoot, "parent", "child.txt");
		const nestedFile = path.join(
			integrationRoot,
			"parent",
			"nested",
			"file.txt",
		);
		const otherFile = path.join(integrationRoot, "other.txt");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(childFile)).toBe(false);
		expect(isNotIgnored(nestedFile)).toBe(false);
		expect(isNotIgnored(otherFile)).toBe(true);
	});

	it("skips .gitignore lookups inside excluded directories", () => {
		host.vfsUpsertFile("/root/.gitignore", "dist/");
		host.vfsUpsertFile("/root/dist/.gitignore", "!index.ts");
		const fileTypeSync = vi.spyOn(host, "fileTypeSync");
		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored("/root/dist/src/index.ts")).toBe(false);
		expect(isNotIgnored("/root/dist/index.ts")).toBe(false);
		expect(fileTypeSync).toHaveBeenCalledExactlyOnceWith("/root/.gitignore");
	});

	it("allows nested rules when only the directory contents are excluded", () => {
		host.vfsUpsertFile("/root/.gitignore", "dist/*");
		host.vfsUpsertFile("/root/dist/.gitignore", "!index.ts");
		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored("/root/dist/index.ts")).toBe(true);
		expect(isNotIgnored("/root/dist/other.ts")).toBe(false);
	});

	it("handles absolute path patterns with leading slash", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "/build");
		const rootBuild = path.join(integrationRoot, "build", "output.js");
		const srcFile = path.join(integrationRoot, "src", "index.ts");
		const srcBuild = path.join(integrationRoot, "src", "build", "output.js");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(rootBuild)).toBe(false);
		expect(isNotIgnored(srcFile)).toBe(true);
		expect(isNotIgnored(srcBuild)).toBe(true);
	});

	it("handles trailing slash (directories only)", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "build/");
		const buildDir = path.join(integrationRoot, "build", "output.js");
		const buildLiteralFile = path.join(integrationRoot, "build");
		const buildJsFile = path.join(integrationRoot, "build.js");
		const nestedBuildDir = path.join(
			integrationRoot,
			"src",
			"build",
			"file.js",
		);

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(buildDir)).toBe(false);
		expect(isNotIgnored(buildLiteralFile)).toBe(true);
		expect(isNotIgnored(buildJsFile)).toBe(true);
		expect(isNotIgnored(nestedBuildDir)).toBe(false);
	});

	it("handles leading and trailing slash (anchored directory)", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "/build/");
		const buildDir = path.join(integrationRoot, "build", "output.js");
		const buildFile = path.join(integrationRoot, "build.js");
		const nestedBuildDir = path.join(
			integrationRoot,
			"src",
			"build",
			"file.js",
		);

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(buildDir)).toBe(false);
		expect(isNotIgnored(buildFile)).toBe(true);
		expect(isNotIgnored(nestedBuildDir)).toBe(true);
	});

	it("handles patterns with slash in the middle", () => {
		const srcDir = path.join(integrationRoot, "src");
		host.vfsUpsertFile(path.join(srcDir, ".gitignore"), "foo/bar.js");

		const directMatch = path.join(srcDir, "foo", "bar.js");
		const nestedMatch = path.join(srcDir, "nested", "foo", "bar.js");
		const otherFile = path.join(srcDir, "baz.js");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(directMatch)).toBe(false);
		expect(isNotIgnored(nestedMatch)).toBe(true);
		expect(isNotIgnored(otherFile)).toBe(true);
	});

	it("handles patterns without slash (match at any level)", () => {
		const srcDir = path.join(integrationRoot, "src");
		host.vfsUpsertFile(path.join(srcDir, ".gitignore"), "*.js");

		const directFile = path.join(srcDir, "baz.js");
		const nestedFile = path.join(srcDir, "foo", "bar.js");
		const deepFile = path.join(srcDir, "nested", "deep", "test.js");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(directFile)).toBe(false);
		expect(isNotIgnored(nestedFile)).toBe(false);
		expect(isNotIgnored(deepFile)).toBe(false);
	});

	it("handles asterisk wildcard", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			"*.log\ndist/",
		);
		const logFile = path.join(integrationRoot, "debug.log");
		const distFile = path.join(integrationRoot, "dist", "bundle.js");
		const srcFile = path.join(integrationRoot, "src", "index.ts");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(logFile)).toBe(false);
		expect(isNotIgnored(distFile)).toBe(false);
		expect(isNotIgnored(srcFile)).toBe(true);
	});

	it("handles wildcards and character ranges", () => {
		host.vfsUpsertFile(
			path.join(integrationRoot, ".gitignore"),
			"test?.js\nfile[0-9].txt",
		);
		const test1 = path.join(integrationRoot, "test1.js");
		const test2 = path.join(integrationRoot, "test2.js");
		const testNoChar = path.join(integrationRoot, "test.js");
		const testTwoChars = path.join(integrationRoot, "test12.js");
		const file1 = path.join(integrationRoot, "file1.txt");
		const file5 = path.join(integrationRoot, "file5.txt");
		const fileA = path.join(integrationRoot, "fileA.txt");
		const other = path.join(integrationRoot, "other.js");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(test1)).toBe(false);
		expect(isNotIgnored(test2)).toBe(false);
		expect(isNotIgnored(testNoChar)).toBe(true);
		expect(isNotIgnored(testTwoChars)).toBe(true);
		expect(isNotIgnored(file1)).toBe(false);
		expect(isNotIgnored(file5)).toBe(false);
		expect(isNotIgnored(fileA)).toBe(true);
		expect(isNotIgnored(other)).toBe(true);
	});

	it("handles leading double asterisk pattern", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "**/foo");
		const rootFoo = path.join(integrationRoot, "foo");
		const barFoo = path.join(integrationRoot, "bar", "foo");
		const deepFoo = path.join(integrationRoot, "deep", "nested", "foo");
		const otherFile = path.join(integrationRoot, "other.txt");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(rootFoo)).toBe(false);
		expect(isNotIgnored(barFoo)).toBe(false);
		expect(isNotIgnored(deepFoo)).toBe(false);
		expect(isNotIgnored(otherFile)).toBe(true);
	});

	it("handles trailing double asterisk pattern", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "abc/**");
		const abcFile = path.join(integrationRoot, "abc", "file.js");
		const abcDeep = path.join(integrationRoot, "abc", "deep", "nested.js");
		const otherFile = path.join(integrationRoot, "other.js");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(abcFile)).toBe(false);
		expect(isNotIgnored(abcDeep)).toBe(false);
		expect(isNotIgnored(otherFile)).toBe(true);
	});

	it("handles middle double asterisk pattern", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "a/**/b");
		const aB = path.join(integrationRoot, "a", "b");
		const aXB = path.join(integrationRoot, "a", "x", "b");
		const aXYB = path.join(integrationRoot, "a", "x", "y", "b");
		const other = path.join(integrationRoot, "other");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(aB)).toBe(false);
		expect(isNotIgnored(aXB)).toBe(false);
		expect(isNotIgnored(aXYB)).toBe(false);
		expect(isNotIgnored(other)).toBe(true);
	});

	it("handles nested .gitignore files", () => {
		host.vfsUpsertFile(path.join(integrationRoot, ".gitignore"), "*.log");
		const srcDir = path.join(integrationRoot, "src");
		host.vfsUpsertFile(path.join(srcDir, ".gitignore"), "temp/");

		const rootLog = path.join(integrationRoot, "root.log");
		const srcLog = path.join(srcDir, "src.log");
		const srcTemp = path.join(srcDir, "temp", "cache.txt");
		const srcFile = path.join(srcDir, "index.ts");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(rootLog)).toBe(false);
		expect(isNotIgnored(srcLog)).toBe(false);
		expect(isNotIgnored(srcTemp)).toBe(false);
		expect(isNotIgnored(srcFile)).toBe(true);
	});

	it("checks file rules even when the parent directory is cached", () => {
		host.vfsUpsertFile("/root/src/.gitignore", "*.log");
		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored("/root/src/index.ts")).toBe(true);
		expect(isNotIgnored("/root/src/debug.log")).toBe(false);
		expect(isNotIgnored("/root/src/index.ts")).toBe(true);
	});

	it("keeps nested overrides local when directories inherit rules", () => {
		host.vfsUpsertFile("/root/.gitignore", "*.log");
		host.vfsUpsertFile("/root/src/.gitignore", "");
		host.vfsUpsertFile("/root/src/utils/.gitignore", "!keep.log");
		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored("/root/src/utils/helpers/keep.log")).toBe(true);
		expect(isNotIgnored("/root/src/utils/helpers/debug.log")).toBe(false);
		expect(isNotIgnored("/root/src/other/keep.log")).toBe(false);
	});

	it("reuses ancestor rules across differently cased paths on a case-insensitive host", () => {
		const workspace = createVFSLinterHost({
			caseSensitive: false,
			cwd: "/root",
		});
		workspace.vfsUpsertFile("/root/.gitignore", "*.log");
		workspace.vfsUpsertFile("/root/src/.gitignore", "!/nested/keep.log");
		const fileTypeSync = vi.spyOn(workspace, "fileTypeSync");
		const isNotIgnored = createGitignoreFilter(workspace);

		expect(isNotIgnored("/root/src/nested/debug.log")).toBe(false);
		expect(fileTypeSync).toHaveBeenCalledTimes(3);

		fileTypeSync.mockClear();

		expect(isNotIgnored("/root/SRC/NESTED/keep.log")).toBe(true);
		expect(isNotIgnored("/root/src/nested/keep.log")).toBe(true);
		expect(fileTypeSync).not.toHaveBeenCalled();
	});

	it("handles negation with leading slash in subdirectory", () => {
		const srcDir = path.join(integrationRoot, "src");
		host.vfsUpsertFile(
			path.join(srcDir, ".gitignore"),
			"*.generated.ts\n!/keep.generated.ts",
		);

		const ignoredFile = path.join(srcDir, "api.generated.ts");
		const keptFile = path.join(srcDir, "keep.generated.ts");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(ignoredFile)).toBe(false);
		expect(isNotIgnored(keptFile)).toBe(true);
	});

	it("handles unanchored pattern in nested .gitignore (should match any depth)", () => {
		const srcDir = path.join(integrationRoot, "src");
		host.vfsUpsertFile(path.join(srcDir, ".gitignore"), "dist");

		const srcDist = path.join(srcDir, "dist", "bundle.js");
		const nestedDist = path.join(srcDir, "nested", "dist", "bundle.js");

		const isNotIgnored = createGitignoreFilter(host);

		expect(isNotIgnored(srcDist)).toBe(false);
		expect(isNotIgnored(nestedDist)).toBe(false);
	});
});
